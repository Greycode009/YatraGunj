// Unit tests never touch real services, but config/env.ts validates on import,
// so provide harmless defaults (real env / .env values still win if present).
const defaults: Record<string, string> = {
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
  REDIS_URL: 'redis://localhost:6379',
  JWT_ACCESS_SECRET: 'unit-test-secret-unit-test-secret-1234',
  S3_BUCKET: 'test',
  S3_ACCESS_KEY: 'test',
  S3_SECRET_KEY: 'test',
};
for (const [key, value] of Object.entries(defaults)) {
  process.env[key] ??= value;
}
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
