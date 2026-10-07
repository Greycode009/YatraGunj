/**
 * Swagger / OpenAPI docs generated from the SAME zod schemas we validate with,
 * so docs can't drift from the real API. Each routes file calls `docs.add(...)`
 * next to its route. Docs are served at /docs (not in production).
 */
import { extendZodWithOpenApi, OpenAPIRegistry, OpenApiGeneratorV3 } from '@asteasolutions/zod-to-openapi';
import type { ZodTypeAny } from 'zod';
import { z } from 'zod';

// Teaches zod schemas how to describe themselves in OpenAPI (patches zod once).
extendZodWithOpenApi(z);

const registry = new OpenAPIRegistry();
registry.registerComponent('securitySchemes', 'bearerAuth', {
  type: 'http',
  scheme: 'bearer',
  bearerFormat: 'JWT',
});

const errorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
    requestId: z.string(),
  }),
});

export interface RouteDoc {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  /** Full path in Express style, e.g. '/api/v1/admin/drivers/:userId' */
  path: string;
  tag: string;
  summary: string;
  /** Requires a bearer token? Default true. */
  auth?: boolean;
  body?: ZodTypeAny;
  query?: z.AnyZodObject;
  params?: z.AnyZodObject;
  /** Successful response body schema (omit for 204). */
  response?: ZodTypeAny;
  successStatus?: 200 | 201 | 204;
  headers?: z.AnyZodObject;
}

export const docs = {
  add(route: RouteDoc): void {
    const status = route.successStatus ?? (route.response ? 200 : 204);
    registry.registerPath({
      method: route.method,
      // Express ":id" -> OpenAPI "{id}"
      path: route.path.replace(/:(\w+)/g, '{$1}'),
      tags: [route.tag],
      summary: route.summary,
      ...(route.auth === false ? {} : { security: [{ bearerAuth: [] }] }),
      request: {
        ...(route.body ? { body: { content: { 'application/json': { schema: route.body } } } } : {}),
        ...(route.query ? { query: route.query } : {}),
        ...(route.params ? { params: route.params } : {}),
        ...(route.headers ? { headers: route.headers } : {}),
      },
      responses: {
        [status]: route.response
          ? { description: 'OK', content: { 'application/json': { schema: route.response } } }
          : { description: 'No content' },
        default: { description: 'Error', content: { 'application/json': { schema: errorSchema } } },
      },
    });
  },

  build(): ReturnType<OpenApiGeneratorV3['generateDocument']> {
    return new OpenApiGeneratorV3(registry.definitions).generateDocument({
      openapi: '3.0.3',
      info: { title: 'Yatragunj API', version: '1.0', description: 'Auto-rickshaw booking for Nepalgunj' },
    });
  },
};
