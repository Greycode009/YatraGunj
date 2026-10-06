import type { Paisa } from './common';
import type { PaymentMethod } from './enums';

export type OnlinePaymentMethod = Exclude<PaymentMethod, 'CASH'>;
export type PaymentStatusValue = 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';

/** How a ride is being paid (part of RideView). */
export interface RidePaymentView {
  method: PaymentMethod;
  /** true once the online payment went through (cash rides stay false) */
  paid: boolean;
  paidAt: string | null;
}

/** App -> open `checkoutUrl` in a browser; the app then watches the ride / payment status. */
export interface StartPaymentResponse {
  paymentId: string;
  checkoutUrl: string;
  amount: Paisa;
  expiresAt: string;
}

export interface PaymentStatusView {
  id: string;
  purpose: 'RIDE_FARE' | 'RIDER_DUES';
  method: PaymentMethod;
  status: PaymentStatusValue;
  amount: Paisa;
  completedAt: string | null;
}

// ---------------------------------------------------------------- rider wallet

export type WalletEntryType = 'COMMISSION' | 'ONLINE_FARE' | 'DUES_PAYMENT' | 'SETTLEMENT' | 'PAYOUT' | 'ADJUSTMENT';

export interface WalletEntryView {
  id: string;
  type: WalletEntryType;
  /** + = AutoRide owes the rider, - = rider owes AutoRide */
  amount: Paisa;
  balanceAfter: Paisa;
  rideId: string | null;
  note: string | null;
  createdAt: string;
}

export interface RiderWalletView {
  /** + = AutoRide owes you (online fares), - = you owe AutoRide (commission on cash rides) */
  balance: Paisa;
  /** owing more than this blocks new rides */
  maxDues: Paisa;
  canTakeRides: boolean;
  entries: WalletEntryView[];
  nextCursor: string | null;
}

/** Admin records money that changed hands outside the app. Amount is always positive. */
export interface AdminWalletActionRequest {
  /** SETTLEMENT = rider gave us cash (+), PAYOUT = we paid the rider (-), ADJUSTMENT = correction (sign below) */
  type: 'SETTLEMENT' | 'PAYOUT' | 'ADJUSTMENT';
  amount: Paisa;
  /** ADJUSTMENT only: true = take money from the rider's balance */
  negative?: boolean;
  note: string;
}
