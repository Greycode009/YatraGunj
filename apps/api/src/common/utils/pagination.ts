/**
 * Cursor pagination: the client sends back `nextCursor` to get the next page.
 * Unlike OFFSET it stays fast on big tables and doesn't skip/duplicate rows
 * when new rows are inserted while paging.
 */
import { z } from 'zod';
import type { Paginated } from '@autoride/types';

export const paginationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().optional(),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export function encodeCursor(id: string): string {
  return Buffer.from(id, 'utf8').toString('base64url');
}

export function decodeCursor(cursor: string | undefined): string | undefined {
  return cursor ? Buffer.from(cursor, 'base64url').toString('utf8') : undefined;
}

/** Repositories fetch `limit + 1` rows; the extra row tells us there is a next page. */
export function toPage<T extends { id: string }>(rows: T[], limit: number): Paginated<T> {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items[items.length - 1];
  return { items, nextCursor: hasMore && last ? encodeCursor(last.id) : null };
}
