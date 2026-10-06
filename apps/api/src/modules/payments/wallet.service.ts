/**
 * The rider's wallet with AutoRide — one running balance + a ledger.
 *
 *   + balance = AutoRide owes the rider   (passengers paid online; AutoRide holds that money)
 *   - balance = the rider owes AutoRide   (commission on rides paid in cash)
 *
 * Every completed ride: COMMISSION  -X% of the fare
 * Ride paid online:      ONLINE_FARE + the full fare
 * Rider pays dues:       DUES_PAYMENT +amount       (online)
 * Admin records:         SETTLEMENT +, PAYOUT -, ADJUSTMENT ±
 *
 * Owing more than RIDER_MAX_DUES blocks going online and making offers.
 */
import type { WalletEntry, WalletEntryType } from '@prisma/client';
import { type AdminWalletActionRequest, ErrorCode, type RiderWalletView, type WalletEntryView } from '@autoride/types';
import { AppError, ForbiddenError } from '../../common/errors';
import { decodeCursor, toPage } from '../../common/utils/pagination';
import { config } from '../../config/env';
import { logger } from '../../infrastructure/logger';
import type { Tx } from '../../infrastructure/transaction';
import type { WalletRepository } from './wallet.repository';

/** AutoRide's share of a fare, in paisa (rounded to the nearest paisa). */
export function commissionFor(fare: number, percent: number): number {
  return Math.round((fare * percent) / 100);
}

export class WalletService {
  constructor(private readonly wallets: WalletRepository) {}

  readonly maxDues = config.payments.riderMaxDues;

  // ----- money movements (called inside other modules' transactions)

  /** Completed ride: charge the commission once. */
  async chargeCommissionInTx(tx: Tx, riderId: string, rideId: string, commission: number): Promise<void> {
    if (commission <= 0 || (await this.wallets.hasEntry(rideId, 'COMMISSION', tx))) return;
    await this.wallets.addEntry({ userId: riderId, type: 'COMMISSION', amount: -commission, rideId }, tx);
  }

  /** Passenger paid online: the rider didn't get cash, so credit the full fare once. */
  async creditOnlineFareInTx(tx: Tx, riderId: string, rideId: string, fare: number, paymentId: string): Promise<void> {
    if (await this.wallets.hasEntry(rideId, 'ONLINE_FARE', tx)) return;
    await this.wallets.addEntry({ userId: riderId, type: 'ONLINE_FARE', amount: fare, rideId, paymentId }, tx);
  }

  async creditDuesPaymentInTx(tx: Tx, riderId: string, amount: number, paymentId: string): Promise<void> {
    await this.wallets.addEntry({ userId: riderId, type: 'DUES_PAYMENT', amount, paymentId }, tx);
  }

  /** Admin records money that changed hands outside the app. */
  async adminEntry(adminId: string, riderId: string, input: AdminWalletActionRequest): Promise<void> {
    const sign = input.type === 'PAYOUT' || (input.type === 'ADJUSTMENT' && input.negative) ? -1 : 1;
    const type: WalletEntryType = input.type;
    await this.wallets.addEntry({ userId: riderId, type, amount: sign * input.amount, note: input.note, createdById: adminId });
    logger.info({ adminId, riderId, type, amount: sign * input.amount }, 'admin wallet entry');
  }

  // ----- reading

  balance(riderId: string): Promise<number> {
    return this.wallets.balance(riderId);
  }

  async canTakeRides(riderId: string): Promise<boolean> {
    return (await this.wallets.balance(riderId)) >= -this.maxDues;
  }

  /** Throws DUES_LIMIT_REACHED (the app shows "pay your dues"). */
  async assertCanTakeRides(riderId: string): Promise<void> {
    const balance = await this.wallets.balance(riderId);
    if (balance < -this.maxDues) {
      throw new ForbiddenError(ErrorCode.DUES_LIMIT_REACHED, 'Please pay your dues to take rides');
    }
  }

  async view(riderId: string, limit = 30, cursor?: string): Promise<RiderWalletView> {
    const [balance, rows] = await Promise.all([this.wallets.balance(riderId), this.wallets.entries(riderId, limit, decodeCursor(cursor))]);
    const page = toPage(rows, limit);
    return {
      balance,
      maxDues: this.maxDues,
      canTakeRides: balance >= -this.maxDues,
      entries: page.items.map(toEntryView),
      nextCursor: page.nextCursor,
    };
  }

  /** How much the rider must pay to clear their dues (0 if they owe nothing). */
  async duesToPay(riderId: string): Promise<number> {
    const balance = await this.wallets.balance(riderId);
    if (balance >= 0) throw new AppError(ErrorCode.PAYMENT_NOT_ALLOWED, 'You have no dues to pay');
    return -balance;
  }
}

function toEntryView(e: WalletEntry): WalletEntryView {
  return {
    id: e.id,
    type: e.type,
    amount: e.amount,
    balanceAfter: e.balanceAfter,
    rideId: e.rideId,
    note: e.note,
    createdAt: e.createdAt.toISOString(),
  };
}
