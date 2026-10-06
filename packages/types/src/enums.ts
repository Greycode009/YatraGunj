/**
 * Shared enums as const objects (not TS `enum`) so they work identically in
 * Node, React Native and Next.js. Values MUST match the Prisma enums.
 */

export const Role = {
  RIDER: 'RIDER',
  DRIVER: 'DRIVER',
  ADMIN: 'ADMIN',
} as const;
export type Role = (typeof Role)[keyof typeof Role];

export const UserStatus = {
  ACTIVE: 'ACTIVE',
  BLOCKED: 'BLOCKED',
} as const;
export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];

export const Language = {
  NE: 'ne',
  EN: 'en',
} as const;
export type Language = (typeof Language)[keyof typeof Language];

export const RideStatus = {
  REQUESTED: 'REQUESTED',
  BIDDING: 'BIDDING',
  DRIVER_ASSIGNED: 'DRIVER_ASSIGNED',
  DRIVER_ARRIVING: 'DRIVER_ARRIVING',
  ARRIVED: 'ARRIVED',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  CANCELLED_BY_RIDER: 'CANCELLED_BY_RIDER',
  CANCELLED_BY_DRIVER: 'CANCELLED_BY_DRIVER',
  CANCELLED_BY_ADMIN: 'CANCELLED_BY_ADMIN',
  NO_DRIVER_FOUND: 'NO_DRIVER_FOUND',
  EXPIRED: 'EXPIRED',
} as const;
export type RideStatus = (typeof RideStatus)[keyof typeof RideStatus];

export const RideType = {
  PRIVATE: 'PRIVATE',
  SHARED: 'SHARED',
} as const;
export type RideType = (typeof RideType)[keyof typeof RideType];

export const PricingMode = {
  BIDDING: 'BIDDING',
  FIXED: 'FIXED',
} as const;
export type PricingMode = (typeof PricingMode)[keyof typeof PricingMode];

export const VehicleType = {
  E_RICKSHAW: 'E_RICKSHAW',
  AUTO_RICKSHAW: 'AUTO_RICKSHAW',
} as const;
export type VehicleType = (typeof VehicleType)[keyof typeof VehicleType];

export const DriverVerificationStatus = {
  PENDING_DOCUMENTS: 'PENDING_DOCUMENTS',
  PENDING_REVIEW: 'PENDING_REVIEW',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  SUSPENDED: 'SUSPENDED',
} as const;
export type DriverVerificationStatus =
  (typeof DriverVerificationStatus)[keyof typeof DriverVerificationStatus];

export const DocumentType = {
  DRIVING_LICENSE: 'DRIVING_LICENSE',
  VEHICLE_BLUEBOOK: 'VEHICLE_BLUEBOOK',
  VEHICLE_PHOTO: 'VEHICLE_PHOTO',
  CITIZENSHIP: 'CITIZENSHIP',
  DRIVER_PHOTO: 'DRIVER_PHOTO',
} as const;
export type DocumentType = (typeof DocumentType)[keyof typeof DocumentType];

export const BidStatus = {
  PENDING: 'PENDING',
  ACCEPTED: 'ACCEPTED',
  REJECTED: 'REJECTED',
  EXPIRED: 'EXPIRED',
  WITHDRAWN: 'WITHDRAWN',
} as const;
export type BidStatus = (typeof BidStatus)[keyof typeof BidStatus];

export const PaymentMethod = {
  CASH: 'CASH',
  ESEWA: 'ESEWA',
  KHALTI: 'KHALTI',
} as const;
export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod];

export const PaymentStatus = {
  PENDING: 'PENDING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
  REFUNDED: 'REFUNDED',
} as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];
