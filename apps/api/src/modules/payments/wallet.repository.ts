/** All database access for `rider_wallets` and `wallet_entries`. */
import type { PrismaClient, WalletEntry, WalletEntryType } from '@prisma/client';
import type { Db } from '../../infrastructure/transaction';

export interface NewWalletEntry {
  userId: string;
  type: WalletEntryType;
  /** paisa, signed (+ = AutoRide owes the rider) */
  amount: number;
  rideId?: string | null;
  paymentId?: string | null;
  note?: string | null;
  createdById?: string | null;
}

export class WalletRepository {
  constructor(private readonly db: PrismaClient) {}

  /**
   * Add one line to the ledger and move the balance by the same amount.
   * Call inside a transaction: both happen or neither. The balance update is a
   * single atomic increment, so two rides finishing at once can't lose money.
   */
  async addEntry(entry: NewWalletEntry, db: Db = this.db): Promise<WalletEntry> {
    const wallet = await db.riderWallet.upsert({
      where: { userId: entry.userId },
      create: { userId: entry.userId, balance: entry.amount },
      update: { balance: { increment: entry.amount } },
    });
    return db.walletEntry.create({
      data: {
        userId: entry.userId,
        type: entry.type,
        amount: entry.amount,
        balanceAfter: wallet.balance,
        rideId: entry.rideId ?? null,
        paymentId: entry.paymentId ?? null,
        note: entry.note ?? null,
        createdById: entry.createdById ?? null,
      },
    });
  }

  /** Has this ride already been charged / credited this way? (keeps money posting idempotent) */
  async hasEntry(rideId: string, type: WalletEntryType, db: Db = this.db): Promise<boolean> {
    return (await db.walletEntry.findUnique({ where: { rideId_type: { rideId, type } } })) !== null;
  }

  async balance(userId: string): Promise<number> {
    return (await this.db.riderWallet.findUnique({ where: { userId } }))?.balance ?? 0;
  }

  /** Newest first; fetches limit + 1 rows (see toPage). */
  entries(userId: string, limit: number, cursorId?: string): Promise<WalletEntry[]> {
    return this.db.walletEntry.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
    });
  }
}
