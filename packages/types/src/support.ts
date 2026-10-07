/**
 * Support tickets: "Report a problem" about a finished ride, answered by an admin.
 * One open ticket per ride per person; the admin's reply arrives as a push notification.
 */
import type { RideStatus, Role } from './enums';
import type { AdminPerson } from './admin';

export type ComplaintStatus = 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'DISMISSED';

/** What a PASSENGER can report about a ride. */
export const PASSENGER_COMPLAINT_CATEGORIES = ['overcharged', 'rude', 'unsafe', 'wrong_route', 'lost_item', 'payment', 'other'] as const;
/** What a RIDER can report about a ride. */
export const RIDER_COMPLAINT_CATEGORIES = ['passenger_rude', 'not_paid', 'wrong_pickup', 'app_problem', 'other'] as const;
export type PassengerComplaintCategory = (typeof PASSENGER_COMPLAINT_CATEGORIES)[number];
export type RiderComplaintCategory = (typeof RIDER_COMPLAINT_CATEGORIES)[number];
export type ComplaintCategory = PassengerComplaintCategory | RiderComplaintCategory;

export const COMPLAINT_LIMITS = {
  descriptionMin: 5,
  descriptionMax: 500,
} as const;

export interface CreateComplaintRequest {
  rideId: string;
  category: ComplaintCategory;
  description: string;
}

/** A ticket as the person who sent it sees it. */
export interface ComplaintView {
  id: string;
  rideId: string | null;
  category: ComplaintCategory;
  description: string;
  status: ComplaintStatus;
  /** the admin's answer, once there is one */
  reply: string | null;
  repliedAt: string | null;
  createdAt: string;
}

/** A ticket on the admin Support page: who sent it, about whom, and the ride. */
export interface AdminComplaint extends ComplaintView {
  /** RIDER = sent by the passenger, DRIVER = by the rider */
  reporterRole: Exclude<Role, 'ADMIN'>;
  reporter: AdminPerson;
  /** the other person on the ride (null if the ride never got a rider) */
  against: AdminPerson | null;
  ride: { id: string; status: RideStatus; pickupLandmark: string | null; dropLandmark: string | null; fare: number | null; completedAt: string | null } | null;
  handledBy: AdminPerson | null;
}

export interface AdminReplyRequest {
  message: string;
  /** RESOLVED (default) closes the ticket; IN_REVIEW keeps it open ("we're looking into it"). */
  status?: 'RESOLVED' | 'IN_REVIEW';
}
