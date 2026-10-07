/**
 * Online payments (eSewa / Khalti) for ride fares and rider dues.
 *
 *   1. app: POST /rides/:id/pay  (or /drivers/me/wallet/pay-dues)
 *        -> a PENDING payment + checkoutUrl (our /pay/<id> page)
 *   2. browser opens /pay/<id> -> sent on to eSewa / Khalti
 *   3. gateway sends the browser back to our return URL
 *        -> we VERIFY with the gateway's API -> COMPLETED (exactly once)
 *        -> ride marked paid + rider's wallet credited, in one transaction
 *   4. both apps get the updated ride over the socket
 *
 * Passengers can pay online during the ride, or after it ends if they chose
 * eSewa/Khalti before it ended. "Got cash instead" (rider) switches back to cash.
 */
import type { Payment, Ride } from '@prisma/client';
import {
  ACTIVE_RIDE_STATUSES,
  ErrorCode,
  type OnlinePaymentMethod,
  type PaymentStatusView,
  type StartPaymentResponse,
} from '@autoride/types';
import { AppError, ConflictError, ForbiddenError, NotFoundError } from '../../common/errors';
import { config } from '../../config/env';
import type { EventBus } from '../../infrastructure/event-bus';
import { logger } from '../../infrastructure/logger';
import type { Checkout, PaymentGateway } from '../../infrastructure/payments/gateways';
import type { TransactionRunner } from '../../infrastructure/transaction';
import type { RidesService } from '../rides/rides.service';
import type { UsersService } from '../users/users.service';
import type { PaymentsRepository } from './payments.repository';
import type { WalletService } from './wallet.service';

/** A payment link works this long. */
const PAYMENT_TTL_MS = 30 * 60_000;
/** After the ride ends, the passenger can still pay online this long. */
const PAY_AFTER_RIDE_MS = 60 * 60_000;
/** Khalti's minimum is Rs 10. */
const MIN_ONLINE_AMOUNT = 1000;

export type PaymentOutcome = { status: 'COMPLETED' | 'PENDING' | 'FAILED'; payment: Payment };

export class PaymentsService {
  constructor(
    private readonly payments: PaymentsRepository,
    private readonly wallet: WalletService,
    private readonly rides: RidesService,
    private readonly users: UsersService,
    private readonly gateways: Record<OnlinePaymentMethod, PaymentGateway>,
    private readonly transactions: TransactionRunner,
    private readonly events: EventBus,
  ) {}

  // ---------------------------------------------------------------- passenger

  /** Choose Cash / eSewa / Khalti during the ride (the rider sees it). */
  async setRideMethod(passengerId: string, rideId: string, method: 'CASH' | OnlinePaymentMethod): Promise<void> {
    const ride = await this.passengerRide(passengerId, rideId);
    if (ride.paidAt) throw new ConflictError('Already paid', ErrorCode.ALREADY_PAID);
    if (!ACTIVE_RIDE_STATUSES.includes(ride.status)) {
      throw new AppError(ErrorCode.PAYMENT_NOT_ALLOWED, 'The ride has ended');
    }
    await this.rides.setPaymentMethod(ride, method);
  }

  async startRidePayment(passengerId: string, rideId: string, method: OnlinePaymentMethod): Promise<StartPaymentResponse> {
    const ride = await this.passengerRide(passengerId, rideId);
    if (ride.paidAt) throw new ConflictError('Already paid', ErrorCode.ALREADY_PAID);
    const amount = ride.finalFare ?? ride.agreedFare;
    const assigned = ride.driverId !== null && ACTIVE_RIDE_STATUSES.includes(ride.status) && ride.status !== 'BIDDING';
    // After the ride: only if they chose online before it ended (else the rider already took cash).
    const justFinished =
      ride.status === 'COMPLETED' && ride.paymentMethod !== 'CASH' && ride.completedAt !== null && Date.now() - ride.completedAt.getTime() < PAY_AFTER_RIDE_MS;
    if (!amount || !(assigned || justFinished)) {
      throw new AppError(ErrorCode.PAYMENT_NOT_ALLOWED, 'Online payment is not possible for this ride now');
    }
    if (ride.paymentMethod !== method) await this.rides.setPaymentMethod(ride, method);
    return this.openPayment({ purpose: 'RIDE_FARE', rideId: ride.id, payerId: passengerId, amount, method });
  }

  // ---------------------------------------------------------------- rider

  /** The passenger couldn't pay online, so they paid the rider cash. */
  async markCashReceived(riderId: string, rideId: string): Promise<void> {
    const ride = await this.rides.getById(rideId);
    if (ride.driverId !== riderId) throw new ForbiddenError(ErrorCode.FORBIDDEN, 'Not your ride');
    if (ride.paidAt) throw new ConflictError('Already paid online', ErrorCode.ALREADY_PAID);
    if (ride.paymentMethod !== 'CASH') await this.rides.setPaymentMethod(ride, 'CASH');
    await this.payments.closeOpenForRide(ride.id); // the passenger shouldn't pay a second time online
  }

  async startDuesPayment(riderId: string, method: OnlinePaymentMethod): Promise<StartPaymentResponse> {
    const amount = await this.wallet.duesToPay(riderId);
    return this.openPayment({ purpose: 'RIDER_DUES', rideId: null, payerId: riderId, amount, method });
  }

  // ---------------------------------------------------------------- both

  async status(userId: string, paymentId: string): Promise<PaymentStatusView> {
    const p = await this.getPayment(paymentId);
    if (p.payerId !== userId) throw new ForbiddenError(ErrorCode.FORBIDDEN, 'Not your payment');
    return { id: p.id, purpose: p.purpose, method: p.method, status: p.status, amount: p.amount, completedAt: p.completedAt?.toISOString() ?? null };
  }

  // ---------------------------------------------------------------- browser pages

  /** /pay/<id>: what the browser should do next (form to eSewa, redirect to Khalti / mock). */
  async checkout(paymentId: string): Promise<{ payment: Payment; checkout: Checkout }> {
    const payment = await this.getPayment(paymentId);
    if (payment.status !== 'PENDING' || (payment.expiresAt && payment.expiresAt < new Date())) {
      throw new AppError(ErrorCode.PAYMENT_NOT_ALLOWED, 'This payment link is no longer valid', 410);
    }
    const payer = await this.users.getById(payment.payerId);
    const checkout = await this.gateway(payment).start({
      paymentId: payment.id,
      amount: payment.amount,
      productName: payment.purpose === 'RIDE_FARE' ? 'Yatragunj ride fare' : 'Yatragunj rider dues',
      customer: { name: payer.name, phone: payer.phone },
    });
    if (checkout.kind === 'redirect' && checkout.providerRef) await this.payments.setProviderRef(payment.id, checkout.providerRef);
    return { payment, checkout };
  }

  /**
   * The gateway sent the browser back: ask the gateway, then record the result.
   * `gaveUp`: they came back through the "failed/cancelled" link — if the gateway
   * hasn't completed it, close this attempt so a retry starts fresh (eSewa needs a
   * new transaction id for every attempt).
   */
  async handleReturn(paymentId: string, params: Record<string, string>, gaveUp = false): Promise<PaymentOutcome> {
    const payment = await this.getPayment(paymentId);
    if (payment.status === 'COMPLETED') return { status: 'COMPLETED', payment };
    if (payment.status === 'REFUNDED') return { status: 'FAILED', payment };
    // FAILED attempts are still checked: money paid at the gateway must never be ignored.

    const result = await this.gateway(payment).verify(payment, params).catch((err: unknown) => {
      logger.error({ err, paymentId }, 'payment verification failed');
      return { status: 'PENDING' as const };
    });
    if (result.status === 'COMPLETED') {
      await this.complete(payment, result.providerRef ?? null);
      return { status: 'COMPLETED', payment: await this.getPayment(paymentId) };
    }
    if (result.status === 'FAILED' || gaveUp) {
      await this.payments.markFailed(paymentId);
      return { status: 'FAILED', payment };
    }
    return { status: result.status, payment };
  }

  async payerOf(paymentId: string): Promise<string> {
    return (await this.getPayment(paymentId)).payerId;
  }

  /** A payment that can still be paid (null if finished or expired). */
  async pendingPayment(paymentId: string): Promise<Payment | null> {
    const p = await this.payments.findById(paymentId);
    return p && p.status === 'PENDING' && (!p.expiresAt || p.expiresAt > new Date()) ? p : null;
  }

  /** Is the mock gateway behind this payment? (the /mock test page must not work otherwise) */
  async isMock(paymentId: string): Promise<boolean> {
    return this.gateway(await this.getPayment(paymentId)).isMock;
  }

  // ---------------------------------------------------------------- helpers

  private async openPayment(input: { purpose: 'RIDE_FARE' | 'RIDER_DUES'; rideId: string | null; payerId: string; amount: number; method: OnlinePaymentMethod }): Promise<StartPaymentResponse> {
    if (input.amount < MIN_ONLINE_AMOUNT) throw new AppError(ErrorCode.PAYMENT_NOT_ALLOWED, 'Online payments start at Rs 10');
    const payment =
      (await this.payments.findOpen(input)) ??
      (await this.payments.create({ ...input, expiresAt: new Date(Date.now() + PAYMENT_TTL_MS) }));
    // Only one open attempt per ride (e.g. switching eSewa -> Khalti closes the eSewa one).
    if (input.rideId) await this.payments.closeOpenForRide(input.rideId, payment.id);
    return {
      paymentId: payment.id,
      checkoutUrl: `${config.publicBaseUrl}/pay/${payment.id}`,
      amount: payment.amount,
      expiresAt: (payment.expiresAt ?? new Date()).toISOString(),
    };
  }

  /** Mark paid + move the money, all in one transaction, exactly once. */
  private async complete(payment: Payment, providerRef: string | null): Promise<void> {
    let ride: Ride | null = null;
    const done = await this.transactions.run(async (tx) => {
      if (!(await this.payments.markCompleted(payment.id, providerRef, tx))) return false; // someone else already did
      if (payment.purpose === 'RIDE_FARE' && payment.rideId) {
        ride = await this.rides.getById(payment.rideId);
        const paidNow = await this.rides.markPaidInTx(tx, ride.id, payment.method === 'KHALTI' ? 'KHALTI' : 'ESEWA');
        if (!paidNow || ride.paymentMethod === 'CASH') {
          // Already paid (other attempt) or the rider took cash: never credit twice — refund instead.
          await this.payments.flagForRefund(payment.id, paidNow ? 'rider took cash' : 'ride already paid', tx);
          logger.error({ paymentId: payment.id, rideId: ride.id }, 'duplicate payment — flagged for refund');
          return true;
        }
        // The rider didn't get this money in cash: AutoRide owes it to them.
        if (ride.driverId) await this.wallet.creditOnlineFareInTx(tx, ride.driverId, ride.id, payment.amount, payment.id);
      } else if (payment.purpose === 'RIDER_DUES') {
        await this.wallet.creditDuesPaymentInTx(tx, payment.payerId, payment.amount, payment.id);
      }
      return true;
    });
    if (!done) return;
    logger.info({ paymentId: payment.id, purpose: payment.purpose, amount: payment.amount }, '💰 payment completed');
    if (ride) await this.rides.announceUpdate(await this.rides.getById((ride as Ride).id));
    await this.events.publish('payments.completed', {
      paymentId: payment.id,
      purpose: payment.purpose,
      payerId: payment.payerId,
      rideId: payment.rideId,
      amount: payment.amount,
    });
  }

  private gateway(payment: Payment): PaymentGateway {
    if (payment.method === 'CASH') throw new AppError(ErrorCode.PAYMENT_NOT_ALLOWED, 'Cash is not paid online');
    return this.gateways[payment.method];
  }

  private async getPayment(id: string): Promise<Payment> {
    const p = await this.payments.findById(id);
    if (!p) throw new NotFoundError('Payment');
    return p;
  }

  private async passengerRide(passengerId: string, rideId: string): Promise<Ride> {
    const ride = await this.rides.getById(rideId);
    if (ride.riderId !== passengerId) throw new ForbiddenError(ErrorCode.FORBIDDEN, 'Not your ride');
    return ride;
  }
}
