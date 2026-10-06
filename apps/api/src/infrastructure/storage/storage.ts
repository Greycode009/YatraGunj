/**
 * File storage (driver documents, photos) on any S3-compatible service:
 * RustFS locally, AWS S3 / Cloudflare R2 / DO Spaces in production.
 *
 * Upload flow (saves the API's bandwidth and works better on slow phones):
 *   1. App asks the API for an upload URL       -> createUploadUrl()
 *   2. App PUTs the file DIRECTLY to storage
 *   3. App tells the API "done"; API checks it  -> head()
 */
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config } from '../../config/env';

export interface PresignedUpload {
  key: string;
  url: string;
  /** The app must send exactly these headers with its PUT. */
  headers: Record<string, string>;
  expiresInSeconds: number;
}

export interface StoredObjectInfo {
  sizeBytes: number;
  contentType: string | undefined;
}

export interface StorageProvider {
  createUploadUrl(
    key: string,
    options: { contentType: string; contentLength: number; expiresInSeconds?: number },
  ): Promise<PresignedUpload>;
  createDownloadUrl(key: string, expiresInSeconds?: number): Promise<string>;
  /** File info if it exists, otherwise null. */
  head(key: string): Promise<StoredObjectInfo | null>;
  delete(key: string): Promise<void>;
  /** Creates the bucket if missing (dev only). Returns true if it was created. */
  ensureBucket(): Promise<boolean>;
}

function httpStatusOf(err: unknown): number | undefined {
  return (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
}

export class S3StorageProvider implements StorageProvider {
  private readonly client: S3Client;
  /** Signs URLs that phones/browsers use (may point at a LAN IP in dev). */
  private readonly signer: S3Client;
  private readonly bucket: string;

  constructor(options: typeof config.storage) {
    this.bucket = options.bucket;
    const base = {
      region: options.region,
      forcePathStyle: options.forcePathStyle,
      credentials: { accessKeyId: options.accessKey, secretAccessKey: options.secretKey },
    };
    this.client = new S3Client({ ...base, ...(options.endpoint ? { endpoint: options.endpoint } : {}) });
    this.signer = options.publicEndpoint
      ? new S3Client({ ...base, endpoint: options.publicEndpoint })
      : this.client;
  }

  async createUploadUrl(
    key: string,
    options: { contentType: string; contentLength: number; expiresInSeconds?: number },
  ): Promise<PresignedUpload> {
    const expiresIn = options.expiresInSeconds ?? 600;
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: options.contentType,
      ContentLength: options.contentLength,
    });
    // Signing content-type and content-length means storage itself rejects
    // a different file type or size — the app can't bypass our limits.
    const url = await getSignedUrl(this.signer, command, {
      expiresIn,
      signableHeaders: new Set(['content-type', 'content-length']),
    });
    return {
      key,
      url,
      headers: { 'Content-Type': options.contentType, 'Content-Length': String(options.contentLength) },
      expiresInSeconds: expiresIn,
    };
  }

  async createDownloadUrl(key: string, expiresInSeconds = 300): Promise<string> {
    return getSignedUrl(this.signer, new GetObjectCommand({ Bucket: this.bucket, Key: key }), {
      expiresIn: expiresInSeconds,
    });
  }

  async head(key: string): Promise<StoredObjectInfo | null> {
    try {
      const res = await this.client.send(new HeadObjectCommand({ Bucket: this.bucket, Key: key }));
      return { sizeBytes: res.ContentLength ?? 0, contentType: res.ContentType };
    } catch (err: unknown) {
      if (httpStatusOf(err) === 404) return null;
      throw err;
    }
  }

  async delete(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  async ensureBucket(): Promise<boolean> {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
      return false;
    } catch (err: unknown) {
      if (httpStatusOf(err) !== 404) throw err;
    }
    await this.client.send(new CreateBucketCommand({ Bucket: this.bucket }));
    return true;
  }
}

export function createStorageProvider(): StorageProvider {
  return new S3StorageProvider(config.storage);
}
