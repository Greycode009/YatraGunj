/**
 * Small fetch wrapper shared by the driver app, rider app and admin panel.
 *
 * - Adds the access token to every request
 * - When the access token expires (401 TOKEN_EXPIRED) it refreshes ONCE and retries
 * - Turns every failure into an `ApiError` with the server's error `code`
 *   (apps translate it with i18n: t(`errors.${err.code}`))
 */
import type { ApiErrorBody, AuthTokens } from '@autoride/types';

export interface StoredTokens {
  accessToken: string;
  refreshToken: string;
}

/** Where tokens are kept: SecureStore on phones, localStorage in the admin panel. */
export interface TokenStore {
  get(): Promise<StoredTokens | null>;
  set(tokens: StoredTokens): Promise<void>;
  clear(): Promise<void>;
}

/** Codes that only exist on the client (network problems). */
export type ClientErrorCode = 'NETWORK_ERROR' | 'TIMEOUT';

export class ApiError extends Error {
  constructor(
    /** Server ErrorCode (e.g. "OTP_INVALID") or a ClientErrorCode */
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly details?: unknown,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface HttpClientOptions {
  baseUrl: string;
  tokens: TokenStore;
  /** Called when the session is over (refresh failed) — app should go to login. */
  onSessionExpired?: () => void;
  timeoutMs?: number;
  /** Pass a custom fetch (e.g. `expo/fetch` to upload files). Defaults to global fetch. */
  fetchImpl?: typeof fetch;
}

export interface RequestOptions {
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  headers?: Record<string, string>;
  /** Public endpoints (login) don't send a token. */
  auth?: boolean;
}

export class HttpClient {
  private refreshing: Promise<boolean> | null = null;

  constructor(private readonly options: HttpClientOptions) {}

  get<T>(path: string, opts: Omit<RequestOptions, 'body'> = {}): Promise<T> {
    return this.request<T>('GET', path, opts);
  }
  post<T>(path: string, body?: unknown, opts: RequestOptions = {}): Promise<T> {
    return this.request<T>('POST', path, { ...opts, body });
  }
  put<T>(path: string, body?: unknown, opts: RequestOptions = {}): Promise<T> {
    return this.request<T>('PUT', path, { ...opts, body });
  }
  patch<T>(path: string, body?: unknown, opts: RequestOptions = {}): Promise<T> {
    return this.request<T>('PATCH', path, { ...opts, body });
  }
  delete<T>(path: string, opts: Omit<RequestOptions, 'body'> = {}): Promise<T> {
    return this.request<T>('DELETE', path, opts);
  }

  async request<T>(method: string, path: string, opts: RequestOptions = {}, isRetry = false): Promise<T> {
    const useAuth = opts.auth ?? true;
    const tokens = useAuth ? await this.options.tokens.get() : null;

    const headers: Record<string, string> = { Accept: 'application/json', ...opts.headers };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (tokens) headers.Authorization = `Bearer ${tokens.accessToken}`;

    const res = await this.send(this.url(path, opts.query), {
      method,
      headers,
      ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
    });

    if (res.status === 401 && useAuth && !isRetry && tokens) {
      const body = await this.readJson(res);
      if (body?.error?.code === 'TOKEN_EXPIRED' && (await this.refreshTokens())) {
        return this.request<T>(method, path, opts, true);
      }
      throw this.toError(res.status, body);
    }

    if (!res.ok) throw this.toError(res.status, await this.readJson(res));
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  /** Exchanges the refresh token for new tokens. Concurrent callers share one refresh. */
  refreshTokens(): Promise<boolean> {
    this.refreshing ??= (async () => {
      try {
        const current = await this.options.tokens.get();
        if (!current) return false;
        const res = await this.send(this.url('/auth/refresh'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ refreshToken: current.refreshToken }),
        });
        if (!res.ok) {
          // Only a definite "no" from the server ends the session (not a network blip).
          if (res.status === 401 || res.status === 403) {
            await this.options.tokens.clear();
            this.options.onSessionExpired?.();
          }
          return false;
        }
        const fresh = (await res.json()) as AuthTokens;
        await this.options.tokens.set({ accessToken: fresh.accessToken, refreshToken: fresh.refreshToken });
        return true;
      } catch {
        return false;
      } finally {
        this.refreshing = null;
      }
    })();
    return this.refreshing;
  }

  private url(path: string, query?: RequestOptions['query']): string {
    const base = `${this.options.baseUrl.replace(/\/$/, '')}/api/v1${path}`;
    if (!query) return base;
    const params = Object.entries(query)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
    return params.length > 0 ? `${base}?${params.join('&')}` : base;
  }

  private async send(url: string, init: RequestInit): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.options.timeoutMs ?? 15_000);
    try {
      return await (this.options.fetchImpl ?? fetch)(url, { ...init, signal: controller.signal });
    } catch (err: unknown) {
      const aborted = err instanceof Error && err.name === 'AbortError';
      throw new ApiError(aborted ? 'TIMEOUT' : 'NETWORK_ERROR', aborted ? 'Request timed out' : 'No internet connection', 0);
    } finally {
      clearTimeout(timer);
    }
  }

  private async readJson(res: Response): Promise<Partial<ApiErrorBody> | null> {
    try {
      return (await res.json()) as Partial<ApiErrorBody>;
    } catch {
      return null;
    }
  }

  private toError(status: number, body: Partial<ApiErrorBody> | null): ApiError {
    const e = body?.error;
    return new ApiError(e?.code ?? 'INTERNAL_ERROR', e?.message ?? `HTTP ${status}`, status, e?.details, e?.requestId);
  }
}
