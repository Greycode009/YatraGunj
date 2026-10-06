/**
 * Sending push notifications. Dev/tests use MockPushProvider (prints to the
 * console). Production uses Expo's push service, which delivers to Android
 * (FCM) and iPhone (APNs) for apps built with Expo.
 *
 * Note: Expo Go on Android cannot receive remote pushes — use a development
 * build (eas build --profile development) to test real pushes on a phone.
 */
import { config } from '../../config/env';
import { logger } from '../logger';

export interface PushMessage {
  /** Expo push token, e.g. "ExponentPushToken[xxxx]" */
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

export interface PushProvider {
  /** Never throws. Returns tokens that are dead (app uninstalled) so we can forget them. */
  send(messages: PushMessage[]): Promise<{ invalidTokens: string[] }>;
}

export class MockPushProvider implements PushProvider {
  async send(messages: PushMessage[]): Promise<{ invalidTokens: string[] }> {
    for (const m of messages) logger.info(`🔔 push to ${m.to.slice(0, 26)}…: ${m.title} — ${m.body}`);
    return { invalidTokens: [] };
  }
}

interface ExpoTicket {
  status: 'ok' | 'error';
  message?: string;
  details?: { error?: string };
}

export class ExpoPushProvider implements PushProvider {
  private static readonly URL = 'https://exp.host/--/api/v2/push/send';
  private static readonly BATCH = 100; // Expo accepts up to 100 messages per request

  constructor(private readonly accessToken: string | undefined) {}

  async send(messages: PushMessage[]): Promise<{ invalidTokens: string[] }> {
    const invalidTokens: string[] = [];
    for (let i = 0; i < messages.length; i += ExpoPushProvider.BATCH) {
      const batch = messages.slice(i, i + ExpoPushProvider.BATCH);
      try {
        const res = await fetch(ExpoPushProvider.URL, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            ...(this.accessToken ? { Authorization: `Bearer ${this.accessToken}` } : {}),
          },
          // high priority + a channel so Android shows it immediately with sound
          body: JSON.stringify(batch.map((m) => ({ ...m, sound: 'default', priority: 'high', channelId: 'default' }))),
          signal: AbortSignal.timeout(10_000),
        });
        if (!res.ok) {
          logger.warn({ status: res.status, body: await res.text() }, 'expo push request failed');
          continue;
        }
        const { data } = (await res.json()) as { data: ExpoTicket[] };
        data.forEach((ticket, idx) => {
          if (ticket.status === 'error') {
            if (ticket.details?.error === 'DeviceNotRegistered') invalidTokens.push(batch[idx]!.to);
            else logger.warn({ ticket }, 'expo push ticket error');
          }
        });
      } catch (err: unknown) {
        logger.warn({ err }, 'expo push failed'); // a push is never worth failing a ride over
      }
    }
    return { invalidTokens };
  }
}

export function createPushProvider(): PushProvider {
  return config.push.provider === 'expo' ? new ExpoPushProvider(config.push.expoAccessToken) : new MockPushProvider();
}
