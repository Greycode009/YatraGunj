/** Payments: app endpoints (JSON) + the browser pages around eSewa/Khalti (HTML). */
import type { Payment } from '@prisma/client';
import type { Request, Response } from 'express';
import type { Language } from '@autoride/types';
import { currentUser } from '../../common/middleware/auth';
import { logger } from '../../infrastructure/logger';
import { rawJsonFields } from '../../infrastructure/payments/gateways';
import type { UsersService } from '../users/users.service';
import { checkoutFormPage, mockGatewayPage, newNonce, payPageCsp, resultPage } from './pay-pages';
import {
  adminWalletSchema,
  langQuerySchema,
  paymentIdParamSchema,
  payWithSchema,
  rideIdParamSchema,
  setMethodSchema,
  userIdParamSchema,
  walletQuerySchema,
} from './payments.schemas';
import type { PaymentOutcome, PaymentsService } from './payments.service';
import type { WalletService } from './wallet.service';

type Outcome = 'COMPLETED' | 'PENDING' | 'FAILED' | 'EXPIRED';

export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly wallet: WalletService,
    private readonly users: UsersService,
  ) {}

  // ----- passenger app

  setMethod = async (req: Request, res: Response): Promise<void> => {
    const { rideId } = rideIdParamSchema.parse(req.params);
    const { method } = setMethodSchema.parse(req.body);
    await this.payments.setRideMethod(currentUser(req).id, rideId, method);
    res.status(204).end();
  };

  payRide = async (req: Request, res: Response): Promise<void> => {
    const { rideId } = rideIdParamSchema.parse(req.params);
    const { method } = payWithSchema.parse(req.body);
    res.status(201).json(await this.payments.startRidePayment(currentUser(req).id, rideId, method));
  };

  status = async (req: Request, res: Response): Promise<void> => {
    const { paymentId } = paymentIdParamSchema.parse(req.params);
    res.json(await this.payments.status(currentUser(req).id, paymentId));
  };

  // ----- rider app

  cashReceived = async (req: Request, res: Response): Promise<void> => {
    const { rideId } = rideIdParamSchema.parse(req.params);
    await this.payments.markCashReceived(currentUser(req).id, rideId);
    res.status(204).end();
  };

  myWallet = async (req: Request, res: Response): Promise<void> => {
    const { cursor } = walletQuerySchema.parse(req.query);
    res.json(await this.wallet.view(currentUser(req).id, 30, cursor));
  };

  payDues = async (req: Request, res: Response): Promise<void> => {
    const { method } = payWithSchema.parse(req.body);
    res.status(201).json(await this.payments.startDuesPayment(currentUser(req).id, method));
  };

  // ----- admin

  adminWalletEntry = async (req: Request, res: Response): Promise<void> => {
    const { userId } = userIdParamSchema.parse(req.params);
    const input = adminWalletSchema.parse(req.body);
    await this.wallet.adminEntry(currentUser(req).id, userId, input);
    res.json(await this.wallet.view(userId));
  };

  // ----- browser pages (public; the payment id is the secret)

  checkoutPage = async (req: Request, res: Response): Promise<void> => {
    const { paymentId } = paymentIdParamSchema.parse(req.params);
    const lang = await this.languageFor(req, paymentId);
    try {
      const { payment, checkout } = await this.payments.checkout(paymentId);
      if (checkout.kind === 'redirect') {
        res.redirect(303, checkout.url);
        return;
      }
      const nonce = newNonce();
      this.htmlHeaders(res, nonce);
      res.send(checkoutFormPage(lang, nonce, payment.method === 'KHALTI' ? 'KHALTI' : 'ESEWA', checkout.action, checkout.fields));
    } catch (err: unknown) {
      logger.warn({ err, paymentId }, 'checkout page failed');
      this.sendResult(res, lang, 'EXPIRED', null);
    }
  };

  mockPage = async (req: Request, res: Response): Promise<void> => {
    const { paymentId } = paymentIdParamSchema.parse(req.params);
    const lang = await this.languageFor(req, paymentId);
    const payment = (await this.payments.isMock(paymentId).catch(() => false)) ? await this.payments.pendingPayment(paymentId) : null;
    if (!payment) {
      this.sendResult(res, lang, 'EXPIRED', null);
      return;
    }
    this.htmlHeaders(res, newNonce());
    res.send(mockGatewayPage(lang, payment.id, payment.method === 'KHALTI' ? 'KHALTI' : 'ESEWA', payment.amount));
  };

  mockSubmit = async (req: Request, res: Response): Promise<void> => {
    const { paymentId } = paymentIdParamSchema.parse(req.params);
    const lang = await this.languageFor(req, paymentId);
    if (!(await this.payments.isMock(paymentId).catch(() => false))) {
      this.sendResult(res, lang, 'EXPIRED', null);
      return;
    }
    const result = String((req.body as Record<string, unknown> | undefined)?.result ?? '');
    this.sendOutcome(res, lang, await this.payments.handleReturn(paymentId, { result }));
  };

  /** eSewa success: ?data=<base64 JSON whose transaction_uuid is our payment id> */
  esewaReturn = async (req: Request, res: Response): Promise<void> => {
    const data = typeof req.query.data === 'string' ? req.query.data : '';
    const paymentId = data ? rawJsonFields(Buffer.from(data, 'base64').toString('utf8')).transaction_uuid : undefined;
    await this.finish(req, res, paymentId, { data });
  };

  /** eSewa failure: ?pid=<payment id>. We still ask eSewa — never trust the URL. */
  esewaFail = async (req: Request, res: Response): Promise<void> => {
    await this.finish(req, res, typeof req.query.pid === 'string' ? req.query.pid : undefined, {}, true);
  };

  /** Khalti: ?pidx=…&purchase_order_id=<payment id>. Verified with Khalti using OUR stored pidx. */
  khaltiReturn = async (req: Request, res: Response): Promise<void> => {
    const id = typeof req.query.purchase_order_id === 'string' ? req.query.purchase_order_id : undefined;
    await this.finish(req, res, id, {});
  };

  // ----- helpers

  private async finish(req: Request, res: Response, paymentId: string | undefined, params: Record<string, string>, gaveUp = false): Promise<void> {
    if (!paymentId || !paymentIdParamSchema.safeParse({ paymentId }).success) {
      this.sendResult(res, 'ne', 'EXPIRED', null);
      return;
    }
    const lang = await this.languageFor(req, paymentId);
    try {
      this.sendOutcome(res, lang, await this.payments.handleReturn(paymentId, params, gaveUp));
    } catch (err: unknown) {
      logger.warn({ err, paymentId }, 'payment return failed');
      this.sendResult(res, lang, 'EXPIRED', null);
    }
  }

  private sendOutcome(res: Response, lang: Language, outcome: PaymentOutcome): void {
    this.sendResult(res, lang, outcome.status, outcome.payment);
  }

  private sendResult(res: Response, lang: Language, outcome: Outcome, payment: Payment | null): void {
    // Opens the right app: passenger app for ride fares, rider app for dues.
    const appLink =
      payment?.purpose === 'RIDER_DUES' ? 'autoride-driver://home' : payment?.rideId ? `autoride://ride/${payment.rideId}` : 'autoride://home';
    this.htmlHeaders(res, newNonce());
    res.send(resultPage(lang, outcome, payment?.method ?? 'ESEWA', appLink));
  }

  private htmlHeaders(res: Response, nonce: string): void {
    res.setHeader('Content-Security-Policy', payPageCsp(nonce));
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.type('html');
  }

  /** ?lang=en|ne, else the payer's app language. */
  private async languageFor(req: Request, paymentId: string): Promise<Language> {
    const { lang } = langQuerySchema.parse(req.query);
    if (lang) return lang;
    const payerId = await this.payments.payerOf(paymentId).catch(() => null);
    return payerId ? (await this.users.getById(payerId)).language : 'ne';
  }
}
