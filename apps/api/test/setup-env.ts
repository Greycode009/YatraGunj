// E2E: uses the real apps/api/.env (Postgres, Redis, S3 from docker compose),
// with a few overrides so tests are deterministic. Real env vars beat .env values.
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
process.env.OTP_DEV_FIXED_CODE = '123456';
process.env.OTP_RESEND_COOLDOWN_SECONDS = '0';
process.env.SMS_PROVIDER = 'mock';
process.env.MAPS_PROVIDER = 'haversine';
process.env.OTP_MAX_PER_HOUR = '1000';
process.env.PAYMENTS_MODE = 'mock';
process.env.PUSH_PROVIDER = 'mock';
process.env.PUBLIC_BASE_URL = 'http://localhost:3000';
