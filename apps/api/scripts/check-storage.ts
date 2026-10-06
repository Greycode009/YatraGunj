/**
 * Checks file storage end to end, exactly like the apps use it:
 * bucket exists -> signed upload link -> upload -> file info -> signed download -> delete.
 *
 *   pnpm --filter @autoride/api check:storage
 */
import { config } from '../src/config/env';
import { createStorageProvider } from '../src/infrastructure/storage/storage';

async function main(): Promise<void> {
  const storage = createStorageProvider();
  console.log(`Storage: ${config.storage.endpoint ?? 'AWS'} / bucket "${config.storage.bucket}"`);

  const created = await storage.ensureBucket();
  console.log(created ? '✔ bucket created' : '✔ bucket exists');

  const key = `healthcheck/${Date.now()}.txt`;
  const body = 'AutoRide storage check';
  const upload = await storage.createUploadUrl(key, { contentType: 'text/plain', contentLength: body.length });
  const put = await fetch(upload.url, { method: 'PUT', headers: upload.headers, body });
  if (!put.ok) throw new Error(`upload failed: ${put.status} ${await put.text()}`);
  console.log('✔ uploaded with a signed link');

  const info = await storage.head(key);
  if (!info || info.sizeBytes !== body.length) throw new Error(`file info wrong: ${JSON.stringify(info)}`);
  console.log(`✔ file info ok (${info.sizeBytes} bytes)`);

  const get = await fetch(await storage.createDownloadUrl(key));
  if (!get.ok || (await get.text()) !== body) throw new Error(`download failed: ${get.status}`);
  console.log('✔ downloaded with a signed link');

  await storage.delete(key);
  console.log('✔ deleted — storage works');
}

main().catch((err: unknown) => {
  console.error('✘ storage check failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
