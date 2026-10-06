/**
 * Driver verification status rules (enforced on the server only).
 *
 *   PENDING_DOCUMENTS --submit--> PENDING_REVIEW --approve--> APPROVED <--reinstate--+
 *                                       |                       |                     |
 *                                    reject                  suspend                  |
 *                                       v                       v                     |
 *                                   REJECTED --(fix + submit)   SUSPENDED ------------+
 */
import { type DocumentType, type DriverVerificationStatus, REQUIRED_DRIVER_DOCUMENTS } from '@autoride/types';

export type DriverAction = 'submit' | 'approve' | 'reject' | 'suspend' | 'reinstate';

/** For each action: which statuses it's allowed from, and the status it moves to. */
export const DRIVER_TRANSITIONS: Record<DriverAction, { from: DriverVerificationStatus[]; to: DriverVerificationStatus }> = {
  submit: { from: ['PENDING_DOCUMENTS', 'REJECTED'], to: 'PENDING_REVIEW' },
  approve: { from: ['PENDING_REVIEW'], to: 'APPROVED' },
  reject: { from: ['PENDING_REVIEW'], to: 'REJECTED' },
  suspend: { from: ['APPROVED'], to: 'SUSPENDED' },
  reinstate: { from: ['SUSPENDED'], to: 'APPROVED' },
};

/** Drivers may edit their details/vehicle/documents only before review or after rejection. */
export const EDITABLE_STATUSES: DriverVerificationStatus[] = ['PENDING_DOCUMENTS', 'REJECTED'];

export interface ChecklistInput {
  name: string | null;
  licenseNumber: string | null;
  hasVehicle: boolean;
  documents: Array<{ type: DocumentType; status: 'PENDING' | 'APPROVED' | 'REJECTED' }>;
}

/** What's still missing before the driver can submit for review. */
export function buildChecklist(input: ChecklistInput) {
  const uploaded = new Map(input.documents.map((d) => [d.type, d.status]));
  const missingDocuments = REQUIRED_DRIVER_DOCUMENTS.filter((type) => !uploaded.has(type));
  const rejectedDocuments = REQUIRED_DRIVER_DOCUMENTS.filter((type) => uploaded.get(type) === 'REJECTED');
  const hasName = Boolean(input.name?.trim());
  const hasLicenseNumber = Boolean(input.licenseNumber);

  return {
    hasName,
    hasLicenseNumber,
    hasVehicle: input.hasVehicle,
    missingDocuments,
    rejectedDocuments,
    canSubmit:
      hasName && hasLicenseNumber && input.hasVehicle && missingDocuments.length === 0 && rejectedDocuments.length === 0,
  };
}

/** Admin can approve only when every required document is approved. */
export function allRequiredDocumentsApproved(documents: ChecklistInput['documents']): boolean {
  const status = new Map(documents.map((d) => [d.type, d.status]));
  return REQUIRED_DRIVER_DOCUMENTS.every((type) => status.get(type) === 'APPROVED');
}
