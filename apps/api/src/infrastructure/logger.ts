/**
 * App-wide logger (pino = fast JSON logs). In development logs are pretty-printed.
 * Inside a request handler prefer `req.log` — it automatically includes the request id.
 */
import pino from 'pino';
import { config } from '../config/env';

export const logger = pino({
  level: config.logLevel,
  redact: {
    paths: ['req.headers.authorization', 'req.headers.cookie', '*.refreshToken', '*.code'],
    censor: '[redacted]',
  },
  ...(config.isProduction || config.isTest
    ? {}
    : {
        transport: {
          target: 'pino-pretty',
          options: { singleLine: true, translateTime: 'SYS:HH:MM:ss', ignore: 'pid,hostname' },
        },
      }),
});

export type Logger = typeof logger;
