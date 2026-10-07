/**
 * Payment gateways: eSewa (ePay v2) and Khalti (KPG-2), plus a mock for tests
 * and offline development. The payments module only talks to `PaymentGateway`.
 *
 * Golden rule: never trust what the browser sends back — always confirm with
 * the gateway's own status/lookup API before marking anything paid.
 *
 *   eSewa : we sign a form (HMAC-SHA256) -> the browser POSTs it to eSewa ->
 *           eSewa redirects back with ?data=<base64 JSON> -> we check its
 *           signature AND call eSewa's status API.
 *   Khalti: we call "initiate" (server-to-server) -> redirect to payment_url ->
 *           Khalti redirects back with ?pidx=… -> we call "lookup".
 */
import { createHmac } from 'node:crypto';
import { config } from '../../config/env';
import { logger } from '../logger';

export type GatewayMethod = 'ESEWA' | 'KHALTI';

export interface CheckoutRequest {
  paymentId: string;
  /** paisa */
  amount: number;
  productName: string;
  customer: { name: string | null; phone: string };
}

/** What the browser should do to start paying. */
export type Checkout =
  | { kind: 'form'; action: string; fields: Record<string, string> }
  | { kind: 'redirect'; url: string; providerRef?: string };

export interface VerifyResult {
  status: 'COMPLETED' | 'PENDING' | 'FAILED';
  providerRef?: string;
}

export interface PaymentGateway {
  readonly method: GatewayMethod;
  /** true = fake gateway (shows our own test page) */
  readonly isMock: boolean;
  start(req: CheckoutRequest): Promise<Checkout>;
  /** `params`: what the gateway sent back to our return URL. */
  verify(payment: { id: string; amount: number; providerRef: string | null }, params: Record<string, string>): Promise<VerifyResult>;
}

const rupees = (paisa: number) => String(Math.round(paisa) / 100);

// ---------------------------------------------------------------- eSewa

/** eSewa signature: base64(HMAC-SHA256(secret, "k1=v1,k2=v2,…")) over the signed field names, in order. */
export function esewaSignature(secret: string, values: Record<string, string>, signedFieldNames: string): string {
  const message = signedFieldNames
    .split(',')
    .map((name) => `${name}=${values[name] ?? ''}`)
    .join(',');
  return createHmac('sha256', secret).update(message).digest('base64');
}

/**
 * eSewa signs values EXACTLY as they appear in its JSON (e.g. "1000.0").
 * JSON.parse would turn 1000.0 into 1000 and break the signature, so we read
 * each top-level value's raw text instead.
 */
export function rawJsonFields(json: string): Record<string, string> {
  const out: Record<string, string> = {};
  // "key": "string value"   or   "key": 1000.0 / true / null
  const re = /"([^"\\]+)"\s*:\s*("(?:[^"\\]|\\.)*"|[^,}\s]+)/g;
  for (const m of json.matchAll(re)) {
    const [, key, raw] = m;
    if (key && raw) out[key] = raw.startsWith('"') ? (JSON.parse(raw) as string) : raw;
  }
  return out;
}

export class EsewaGateway implements PaymentGateway {
  readonly method = 'ESEWA' as const;
  readonly isMock = false;
  private readonly formUrl: string;
  private readonly statusUrl: string;

  constructor(
    private readonly productCode: string,
    private readonly secretKey: string,
    env: 'test' | 'live',
    private readonly publicBaseUrl: string,
  ) {
    this.formUrl = env === 'live' ? 'https://epay.esewa.com.np/api/epay/main/v2/form' : 'https://rc-epay.esewa.com.np/api/epay/main/v2/form';
    this.statusUrl = env === 'live' ? 'https://esewa.com.np/api/epay/transaction/status/' : 'https://rc.esewa.com.np/api/epay/transaction/status/';
  }

  async start(req: CheckoutRequest): Promise<Checkout> {
    const total = rupees(req.amount);
    const fields: Record<string, string> = {
      amount: total,
      tax_amount: '0',
      total_amount: total,
      transaction_uuid: req.paymentId,
      product_code: this.productCode,
      product_service_charge: '0',
      product_delivery_charge: '0',
      success_url: `${this.publicBaseUrl}/payments/esewa/return`,
      failure_url: `${this.publicBaseUrl}/payments/esewa/fail?pid=${req.paymentId}`,
      signed_field_names: 'total_amount,transaction_uuid,product_code',
    };
    fields.signature = esewaSignature(this.secretKey, fields, fields.signed_field_names!);
    return { kind: 'form', action: this.formUrl, fields };
  }

  async verify(payment: { id: string; amount: number }, params: Record<string, string>): Promise<VerifyResult> {
    // 1) If eSewa sent data back, its signature must be ours (else someone faked the redirect).
    if (params.data) {
      const values = rawJsonFields(Buffer.from(params.data, 'base64').toString('utf8'));
      const expected = esewaSignature(this.secretKey, values, values.signed_field_names ?? '');
      if (expected !== values.signature || values.transaction_uuid !== payment.id) {
        // Forged or broken redirect: ignore it (don't fail a real payment) and just ask eSewa below.
        logger.warn({ paymentId: payment.id }, 'eSewa return data has a bad signature or wrong id — ignoring it');
      }
    }
    // 2) Ask eSewa directly — this is the answer we trust.
    const url = `${this.statusUrl}?${new URLSearchParams({ product_code: this.productCode, total_amount: rupees(payment.amount), transaction_uuid: payment.id })}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return { status: 'PENDING' };
    const body = (await res.json()) as { status?: string; ref_id?: string | null; total_amount?: number | string };
    if (body.status === 'COMPLETE' && Math.round(Number(body.total_amount) * 100) === payment.amount) {
      return { status: 'COMPLETED', ...(body.ref_id ? { providerRef: body.ref_id } : {}) };
    }
    if (body.status === 'PENDING' || body.status === 'AMBIGUOUS') return { status: 'PENDING' };
    return { status: 'FAILED' };
  }
}

// ---------------------------------------------------------------- Khalti

export class KhaltiGateway implements PaymentGateway {
  readonly method = 'KHALTI' as const;
  readonly isMock = false;
  private readonly baseUrl: string;

  constructor(
    private readonly secretKey: string,
    env: 'sandbox' | 'live',
    private readonly publicBaseUrl: string,
  ) {
    this.baseUrl = env === 'live' ? 'https://khalti.com/api/v2' : 'https://dev.khalti.com/api/v2';
  }

  private async post<T>(path: string, body: unknown): Promise<{ ok: boolean; body: T }> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'POST',
      headers: { Authorization: `Key ${this.secretKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    return { ok: res.ok, body: (await res.json()) as T };
  }

  async start(req: CheckoutRequest): Promise<Checkout> {
    const { ok, body } = await this.post<{ pidx?: string; payment_url?: string }>('/epayment/initiate/', {
      return_url: `${this.publicBaseUrl}/payments/khalti/return`,
      website_url: this.publicBaseUrl,
      amount: req.amount, // Khalti uses paisa
      purchase_order_id: req.paymentId,
      purchase_order_name: req.productName,
      customer_info: { name: req.customer.name ?? 'Yatragunj customer', phone: req.customer.phone.replace(/^\+977/, '') },
    });
    if (!ok || !body.pidx || !body.payment_url) {
      logger.error({ body }, 'Khalti initiate failed');
      throw new Error('Khalti did not start the payment');
    }
    return { kind: 'redirect', url: body.payment_url, providerRef: body.pidx };
  }

  async verify(payment: { id: string; amount: number; providerRef: string | null }): Promise<VerifyResult> {
    if (!payment.providerRef) return { status: 'FAILED' };
    const { body } = await this.post<{ status?: string; total_amount?: number; transaction_id?: string | null }>('/epayment/lookup/', {
      pidx: payment.providerRef,
    });
    // Only "Completed" is success (Khalti's own rule).
    if (body.status === 'Completed' && body.total_amount === payment.amount) {
      return { status: 'COMPLETED', providerRef: payment.providerRef };
    }
    if (body.status === 'Pending' || body.status === 'Initiated') return { status: 'PENDING' };
    return { status: 'FAILED' };
  }
}

// ---------------------------------------------------------------- mock

/** Our own fake checkout page (/pay/<id>/mock) — for tests and working offline. */
export class MockGateway implements PaymentGateway {
  readonly isMock = true;
  constructor(
    readonly method: GatewayMethod,
    private readonly publicBaseUrl: string,
  ) {}

  async start(req: CheckoutRequest): Promise<Checkout> {
    return { kind: 'redirect', url: `${this.publicBaseUrl}/pay/${req.paymentId}/mock`, providerRef: `mock-${req.paymentId}` };
  }

  async verify(_payment: { id: string }, params: Record<string, string>): Promise<VerifyResult> {
    return params.result === 'success' ? { status: 'COMPLETED' } : { status: 'FAILED' };
  }
}

// ---------------------------------------------------------------- switched off

/** Production without a Khalti key: Khalti simply isn't offered (never a mock). */
export class DisabledGateway implements PaymentGateway {
  readonly isMock = false;
  constructor(readonly method: GatewayMethod) {}
  async start(): Promise<Checkout> {
    throw new Error(`${this.method} is not configured`);
  }
  async verify(): Promise<VerifyResult> {
    return { status: 'FAILED' };
  }
}

// ---------------------------------------------------------------- factory

export function createPaymentGateways(): Record<GatewayMethod, PaymentGateway> {
  const base = config.publicBaseUrl;
  const p = config.payments;
  if (p.mode === 'mock') return { ESEWA: new MockGateway('ESEWA', base), KHALTI: new MockGateway('KHALTI', base) };
  return {
    ESEWA: new EsewaGateway(p.esewa.productCode, p.esewa.secretKey, p.esewa.env, base),
    // No Khalti key: the mock page in development, switched off in production.
    KHALTI: p.khalti.secretKey
      ? new KhaltiGateway(p.khalti.secretKey, p.khalti.env, base)
      : config.isProduction
        ? new DisabledGateway('KHALTI')
        : new MockGateway('KHALTI', base),
  };
}
