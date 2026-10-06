import type { DocumentType, DriverVerificationStatus, VehicleType } from './enums';

export const DocumentStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const;
export type DocumentStatus = (typeof DocumentStatus)[keyof typeof DocumentStatus];

/** Documents a driver must upload before submitting for review. */
export const REQUIRED_DRIVER_DOCUMENTS: readonly DocumentType[] = [
  'DRIVING_LICENSE',
  'VEHICLE_BLUEBOOK',
  'VEHICLE_PHOTO',
  'CITIZENSHIP',
] as const;

export const DOCUMENT_ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const;
export type DocumentMimeType = (typeof DOCUMENT_ALLOWED_MIME_TYPES)[number];

/** Apps should compress photos below this before uploading (cheap phones, slow data). */
export const DOCUMENT_MAX_BYTES = 5 * 1024 * 1024;

export interface DriverDocumentView {
  type: DocumentType;
  status: DocumentStatus;
  mimeType: string;
  sizeBytes: number;
  reviewNote: string | null;
  uploadedAt: string;
  /** Short-lived signed URL, present only where the caller may view the file. */
  viewUrl?: string;
}

export interface VehicleView {
  id: string;
  type: VehicleType;
  plateNumber: string;
  make: string | null;
  model: string | null;
  color: string | null;
  seats: number;
}

export interface DriverRegistrationChecklist {
  hasName: boolean;
  hasLicenseNumber: boolean;
  hasVehicle: boolean;
  missingDocuments: DocumentType[];
  rejectedDocuments: DocumentType[];
  canSubmit: boolean;
}

export interface DriverMeView {
  userId: string;
  name: string | null;
  phone: string;
  verificationStatus: DriverVerificationStatus;
  /** Average rating from riders (5.0 for new drivers). */
  rating: number;
  licenseNumber: string | null;
  citizenshipNumber: string | null;
  rejectionReason: string | null;
  suspendedReason: string | null;
  submittedAt: string | null;
  approvedAt: string | null;
  vehicle: VehicleView | null;
  documents: DriverDocumentView[];
  checklist: DriverRegistrationChecklist;
}

export interface DocumentUploadUrlResponse {
  key: string;
  uploadUrl: string;
  method: 'PUT';
  headers: Record<string, string>;
  expiresInSeconds: number;
}
