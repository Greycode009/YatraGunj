import {
  DOCUMENT_ALLOWED_MIME_TYPES,
  DOCUMENT_MAX_BYTES,
  DocumentStatus,
  DocumentType,
  DriverVerificationStatus,
} from '@autoride/types';
import { z } from 'zod';
import { paginationQuerySchema } from '../../common/utils/pagination';
import { vehicleResponseSchema } from '../vehicles/vehicles.schemas';

// ---------- driver app ----------

export const updateDriverMeSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    licenseNumber: z.string().trim().min(5).max(30).optional(),
    citizenshipNumber: z.string().trim().min(3).max(30).optional(),
  })
  .strict();
export type UpdateDriverMeInput = z.infer<typeof updateDriverMeSchema>;

export const documentUploadUrlSchema = z
  .object({
    type: z.nativeEnum(DocumentType),
    contentType: z.enum(DOCUMENT_ALLOWED_MIME_TYPES),
    sizeBytes: z.number().int().min(1).max(DOCUMENT_MAX_BYTES, 'File is too large (max 5 MB) — compress the photo'),
  })
  .strict();
export type DocumentUploadUrlInput = z.infer<typeof documentUploadUrlSchema>;

export const confirmDocumentSchema = z
  .object({
    type: z.nativeEnum(DocumentType),
    key: z.string().min(10).max(300).describe('The `key` returned by the upload-url call'),
  })
  .strict();
export type ConfirmDocumentInput = z.infer<typeof confirmDocumentSchema>;

export const documentTypeParamSchema = z.object({ type: z.nativeEnum(DocumentType) });

// ---------- admin ----------

export const userIdParamSchema = z.object({ userId: z.string().uuid() });

export const adminListDriversQuerySchema = paginationQuerySchema.extend({
  status: z.nativeEnum(DriverVerificationStatus).optional(),
  phone: z.string().max(20).optional().describe('Search by phone, e.g. 9812345678'),
});

export const reviewDocumentSchema = z
  .object({
    decision: z.enum(['APPROVED', 'REJECTED']),
    note: z.string().trim().max(300).optional(),
  })
  .strict()
  .refine((v) => v.decision === 'APPROVED' || Boolean(v.note), {
    message: 'A note is required when rejecting (tell the driver what to fix)',
    path: ['note'],
  });

export const reasonSchema = z.object({ reason: z.string().trim().min(3).max(500) }).strict();

// ---------- responses ----------

export const documentViewSchema = z.object({
  type: z.nativeEnum(DocumentType),
  status: z.nativeEnum(DocumentStatus),
  mimeType: z.string(),
  sizeBytes: z.number(),
  reviewNote: z.string().nullable(),
  uploadedAt: z.string(),
  viewUrl: z.string().optional(),
});

export const driverMeResponseSchema = z.object({
  userId: z.string().uuid(),
  name: z.string().nullable(),
  phone: z.string(),
  verificationStatus: z.nativeEnum(DriverVerificationStatus),
  rating: z.number(),
  licenseNumber: z.string().nullable(),
  citizenshipNumber: z.string().nullable(),
  rejectionReason: z.string().nullable(),
  suspendedReason: z.string().nullable(),
  submittedAt: z.string().nullable(),
  approvedAt: z.string().nullable(),
  vehicle: vehicleResponseSchema.nullable(),
  documents: z.array(documentViewSchema),
  checklist: z.object({
    hasName: z.boolean(),
    hasLicenseNumber: z.boolean(),
    hasVehicle: z.boolean(),
    missingDocuments: z.array(z.nativeEnum(DocumentType)),
    rejectedDocuments: z.array(z.nativeEnum(DocumentType)),
    canSubmit: z.boolean(),
  }),
});

export const uploadUrlResponseSchema = z.object({
  key: z.string(),
  uploadUrl: z.string(),
  method: z.literal('PUT'),
  headers: z.record(z.string()),
  expiresInSeconds: z.number(),
});

export const adminDriverListItemSchema = z.object({
  userId: z.string().uuid(),
  name: z.string().nullable(),
  phone: z.string(),
  verificationStatus: z.nativeEnum(DriverVerificationStatus),
  submittedAt: z.string().nullable(),
  createdAt: z.string(),
  plateNumber: z.string().nullable(),
  documents: z.object({ pending: z.number(), approved: z.number(), rejected: z.number() }),
});

export const adminDriverListSchema = z.object({
  items: z.array(adminDriverListItemSchema),
  nextCursor: z.string().nullable(),
});
