/** All database access for `payments`. */
import type { Payment, PaymentMethod, PaymentPurpose, PrismaClient } from '@prisma/client';
import type { Db } from '../../infrastructure/transaction';

export class PaymentsRepository {
  constructor(private readonly db: PrismaClient) {}

  create(data: {
    purpose: PaymentPurpose;
    rideId: string | null;
    payerId: string;
    amount: number;
    method: PaymentMethod;
    expiresAt: Date;
  }): Promise<Payment> {
    return this.db.payment.create({ data });
  }

  findById(id: string): Promise<Payment | null> {
    return this.db.payment.findUnique({ where: { id } });
  }

  /** An unfinished attempt we can reuse (same payer, same thing, same method, not expired). */
  findOpen(filter: { payerId: string; purpose: PaymentPurpose; rideId: string | null; method: PaymentMethod; amount: number }): Promise<Payment | null> {
    return this.db.payment.findFirst({
      where: { ...filter, status: 'PENDING', expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async setProviderRef(id: string, providerRef: string): Promise<void> {
    await this.db.payment.update({ where: { id }, data: { providerRef } });
  }

  /**
   * -> COMPLETED exactly once (false if another request already did it).
   * Also from FAILED: an attempt we closed can still be paid at the gateway, and that money must be recorded.
   */
  async markCompleted(id: string, providerRef: string | null, db: Db = this.db): Promise<boolean> {
    const { count } = await db.payment.updateMany({
      where: { id, status: { in: ['PENDING', 'FAILED'] } },
      data: { status: 'COMPLETED', completedAt: new Date(), ...(providerRef ? { providerRef } : {}) },
    });
    return count === 1;
  }

  async markFailed(id: string): Promise<void> {
    await this.db.payment.updateMany({ where: { id, status: 'PENDING' }, data: { status: 'FAILED' } });
  }

  /** Close every other unfinished attempt for this ride (switching method, or cash taken). */
  async closeOpenForRide(rideId: string, exceptId?: string): Promise<void> {
    await this.db.payment.updateMany({
      where: { rideId, status: 'PENDING', ...(exceptId ? { id: { not: exceptId } } : {}) },
      data: { status: 'FAILED' },
    });
  }

  /** Money arrived for a ride that was already paid: keep a note so an admin refunds it. */
  async flagForRefund(id: string, reason: string, db: Db = this.db): Promise<void> {
    await db.payment.update({ where: { id }, data: { metadata: { needsRefund: true, reason } } });
  }
}
