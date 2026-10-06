/**
 * The single Prisma client for the whole app (it manages a connection pool).
 * RULE: only repository files import this. Services call repositories.
 */
import { PrismaClient } from '@prisma/client';
import { config } from '../config/env';

export const prisma = new PrismaClient({
  datasources: { db: { url: config.databaseUrl } },
});
