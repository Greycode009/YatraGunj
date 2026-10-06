/**
 * Loads and validates environment variables ONCE at startup.
 * If anything is missing/wrong the app refuses to start with a clear message,
 * instead of crashing later in the middle of a ride.
 *
 * Usage anywhere:  import { config } from '../config/env';  config.auth.accessSecret
 */
import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

// apps/api/.env — works from both src/config (tsx) and dist/config (node).
// Variables already set in the real environment win over the file.
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const optionalString = z
  .string()
  .optional()
  .transform((v) => (v === '' ? undefined : v));

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3000),
    CORS_ORIGINS: z.string().default('*'),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),

    DATABASE_URL: z.string().url(),
    REDIS_URL: z.string().url(),

    JWT_ACCESS_SECRET: z.string().min(32, 'must be at least 32 characters'),
    JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().default(900),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),

    OTP_LENGTH: z.coerce.number().int().min(4).max(8).default(6),
    OTP_TTL_SECONDS: z.coerce.number().int().positive().default(300),
    OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
    OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().min(0).default(30),
    OTP_MAX_PER_HOUR: z.coerce.number().int().positive().default(5),
    OTP_DEV_FIXED_CODE: optionalString.pipe(z.string().regex(/^\d{4,8}$/).optional()),
    /** Safety net for the SMS bill: at most this many OTP texts per hour for the whole app. */
    OTP_GLOBAL_MAX_PER_HOUR: z.coerce.number().int().positive().default(2000),

    SMS_PROVIDER: z.enum(['mock', 'sparrow']).default('mock'),
    SPARROW_SMS_TOKEN: optionalString,
    SPARROW_SMS_FROM: optionalString,

    MAPS_PROVIDER: z.enum(['osrm', 'haversine']).default('osrm'),
    OSRM_BASE_URL: z.string().url().default('https://router.project-osrm.org'),
    MAPS_TIMEOUT_MS: z.coerce.number().int().positive().default(3000),

    S3_ENDPOINT: optionalString.pipe(z.string().url().optional()),
    S3_PUBLIC_ENDPOINT: optionalString.pipe(z.string().url().optional()),
    S3_REGION: z.string().default('us-east-1'),
    S3_BUCKET: z.string().min(1),
    S3_ACCESS_KEY: z.string().min(1),
    S3_SECRET_KEY: z.string().min(1),
    S3_FORCE_PATH_STYLE: z.enum(['true', 'false']).default('true').transform((v) => v === 'true'),

    /** Address people outside the app use (trip-share links in SMS). Phones on Wi-Fi: your PC's LAN IP. */
    // On Render this defaults to the service's own public https address.
    PUBLIC_BASE_URL: z.string().url().default(process.env.RENDER_EXTERNAL_URL ?? 'http://localhost:3000'),

    /** mock = print to the console; expo = Expo push service (needs a dev/production build, not Expo Go). */
    PUSH_PROVIDER: z.enum(['mock', 'expo']).default('mock'),
    /** Optional: only if "enhanced push security" is turned on in your Expo account. */
    EXPO_ACCESS_TOKEN: optionalString,

    /** mock = built-in fake gateway (tests/offline dev); gateway = real eSewa/Khalti (test or live). */
    PAYMENTS_MODE: z.enum(['mock', 'gateway']).default('mock'),
    ESEWA_ENV: z.enum(['test', 'live']).default('test'),
    ESEWA_PRODUCT_CODE: z.string().default('EPAYTEST'),
    /** eSewa's PUBLIC test key is used when ESEWA_ENV=test and this is empty. */
    ESEWA_SECRET_KEY: optionalString,
    KHALTI_ENV: z.enum(['sandbox', 'live']).default('sandbox'),
    /** From test-admin.khalti.com (sandbox) or admin.khalti.com (live). Empty = Khalti uses the mock page. */
    KHALTI_SECRET_KEY: optionalString,
    /** A rider who owes more than this (rupees) can't take rides until they pay. */
    RIDER_MAX_DUES_RUPEES: z.coerce.number().int().min(0).default(1000),

    RATE_LIMIT_TTL_SECONDS: z.coerce.number().int().positive().default(60),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && env.OTP_DEV_FIXED_CODE) {
      ctx.addIssue({ code: 'custom', path: ['OTP_DEV_FIXED_CODE'], message: 'must not be set in production' });
    }
    if (env.NODE_ENV === 'production' && env.SMS_PROVIDER === 'mock') {
      ctx.addIssue({ code: 'custom', path: ['SMS_PROVIDER'], message: 'mock is not allowed in production' });
    }
    if (env.NODE_ENV === 'production' && env.PUSH_PROVIDER === 'mock') {
      ctx.addIssue({ code: 'custom', path: ['PUSH_PROVIDER'], message: 'mock is not allowed in production' });
    }
    if (env.NODE_ENV === 'production') {
      if (env.PAYMENTS_MODE === 'mock') ctx.addIssue({ code: 'custom', path: ['PAYMENTS_MODE'], message: 'mock is not allowed in production' });
      // Test gateways accept public test wallets — never in production.
      if (env.ESEWA_ENV !== 'live') ctx.addIssue({ code: 'custom', path: ['ESEWA_ENV'], message: 'must be live in production' });
      if (env.KHALTI_SECRET_KEY && env.KHALTI_ENV !== 'live') {
        ctx.addIssue({ code: 'custom', path: ['KHALTI_ENV'], message: 'must be live in production (or leave KHALTI_SECRET_KEY empty to switch Khalti off)' });
      }
      if (env.CORS_ORIGINS === '*') {
        ctx.addIssue({ code: 'custom', path: ['CORS_ORIGINS'], message: 'list your admin panel origin(s) in production, e.g. https://admin.example.com' });
      }
      // Behind Caddy/a load balancer this decides which IP rate limits see; it must be a conscious choice.
      if (process.env.TRUST_PROXY_HOPS === undefined) {
        ctx.addIssue({ code: 'custom', path: ['TRUST_PROXY_HOPS'], message: 'set explicitly in production (1 behind Caddy)' });
      }
    }
    if (env.ESEWA_ENV === 'live' && !env.ESEWA_SECRET_KEY) {
      ctx.addIssue({ code: 'custom', path: ['ESEWA_SECRET_KEY'], message: 'required when ESEWA_ENV=live' });
    }
    if (env.SMS_PROVIDER === 'sparrow' && (!env.SPARROW_SMS_TOKEN || !env.SPARROW_SMS_FROM)) {
      ctx.addIssue({ code: 'custom', path: ['SPARROW_SMS_TOKEN'], message: 'token and from are required for sparrow' });
    }
  });

function loadEnv(): z.infer<typeof envSchema> {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment variables (check apps/api/.env):\n${lines}`);
  }
  return parsed.data;
}

const env = loadEnv();

/** Grouped, typed config. Import this — never read process.env directly elsewhere. */
export const config = {
  env: env.NODE_ENV,
  isProduction: env.NODE_ENV === 'production',
  isTest: env.NODE_ENV === 'test',
  port: env.PORT,
  corsOrigins: env.CORS_ORIGINS === '*' ? ('*' as const) : env.CORS_ORIGINS.split(',').map((o) => o.trim()),
  logLevel: env.LOG_LEVEL,
  trustProxyHops: env.TRUST_PROXY_HOPS,
  databaseUrl: env.DATABASE_URL,
  redisUrl: env.REDIS_URL,
  auth: {
    accessSecret: env.JWT_ACCESS_SECRET,
    accessTtlSeconds: env.JWT_ACCESS_TTL_SECONDS,
    refreshTtlSeconds: env.REFRESH_TOKEN_TTL_DAYS * 24 * 3600,
  },
  otp: {
    length: env.OTP_LENGTH,
    ttlSeconds: env.OTP_TTL_SECONDS,
    maxAttempts: env.OTP_MAX_ATTEMPTS,
    resendCooldownSeconds: env.OTP_RESEND_COOLDOWN_SECONDS,
    maxPerHour: env.OTP_MAX_PER_HOUR,
    devFixedCode: env.OTP_DEV_FIXED_CODE,
    globalMaxPerHour: env.OTP_GLOBAL_MAX_PER_HOUR,
  },
  sms: {
    provider: env.SMS_PROVIDER,
    sparrowToken: env.SPARROW_SMS_TOKEN,
    sparrowFrom: env.SPARROW_SMS_FROM,
  },
  maps: {
    provider: env.MAPS_PROVIDER,
    osrmBaseUrl: env.OSRM_BASE_URL,
    timeoutMs: env.MAPS_TIMEOUT_MS,
  },
  storage: {
    endpoint: env.S3_ENDPOINT,
    publicEndpoint: env.S3_PUBLIC_ENDPOINT,
    region: env.S3_REGION,
    bucket: env.S3_BUCKET,
    accessKey: env.S3_ACCESS_KEY,
    secretKey: env.S3_SECRET_KEY,
    forcePathStyle: env.S3_FORCE_PATH_STYLE,
  },
  publicBaseUrl: env.PUBLIC_BASE_URL.replace(/\/$/, ''),
  push: {
    provider: env.PUSH_PROVIDER,
    expoAccessToken: env.EXPO_ACCESS_TOKEN,
  },
  payments: {
    mode: env.PAYMENTS_MODE,
    esewa: {
      env: env.ESEWA_ENV,
      productCode: env.ESEWA_PRODUCT_CODE,
      // eSewa's published UAT key — only ever used against their test servers.
      secretKey: env.ESEWA_SECRET_KEY ?? (env.ESEWA_ENV === 'test' ? '8gBm/:&EnhH.1/q' : ''),
    },
    khalti: { env: env.KHALTI_ENV, secretKey: env.KHALTI_SECRET_KEY },
    riderMaxDues: env.RIDER_MAX_DUES_RUPEES * 100, // paisa
  },
  rateLimit: {
    windowSeconds: env.RATE_LIMIT_TTL_SECONDS,
    max: env.RATE_LIMIT_MAX,
  },
};

export type AppConfig = typeof config;
