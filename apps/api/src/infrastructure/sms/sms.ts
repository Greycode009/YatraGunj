/**
 * Sending SMS. Dev uses MockSmsProvider (prints to the console).
 * Production uses a real Nepali gateway — add more gateways as new classes.
 */
import { config } from '../../config/env';
import { logger } from '../logger';

export interface SmsProvider {
  /** `to` is "+977…". Throws if the gateway fails. */
  send(to: string, text: string): Promise<void>;
}

export class MockSmsProvider implements SmsProvider {
  async send(to: string, text: string): Promise<void> {
    logger.info(`📱 SMS to ${to}: ${text}`);
  }
}

/**
 * Sparrow SMS (Nepal). Check the endpoint/fields against your Sparrow account
 * docs before going live.
 */
export class SparrowSmsProvider implements SmsProvider {
  constructor(
    private readonly token: string,
    private readonly from: string,
  ) {}

  async send(to: string, text: string): Promise<void> {
    const res = await fetch('https://api.sparrowsms.com/v2/sms/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        token: this.token,
        from: this.from,
        to: to.replace(/^\+977/, ''), // Sparrow wants the 10-digit local number
        text,
      }).toString(),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      throw new Error(`Sparrow SMS failed: HTTP ${res.status} ${await res.text()}`);
    }
  }
}

export function createSmsProvider(): SmsProvider {
  const { provider, sparrowToken, sparrowFrom } = config.sms;
  if (provider === 'sparrow' && sparrowToken && sparrowFrom) {
    return new SparrowSmsProvider(sparrowToken, sparrowFrom);
  }
  return new MockSmsProvider();
}
