/**
 * 401 后的 token 刷新决策。
 * 刷新期间到达的请求排队，只发一次刷新；刷新失败时保留原 token，由调用方决定是否登出。
 */

export interface RetryableRequest {
  _retry?: boolean;
}

export interface TokenRefreshDeps<TRequest extends RetryableRequest> {
  readToken: () => string | null;
  writeToken: (token: string) => void;
  /** 新 token 写入后调用，用来广播给其它标签页（可选）。 */
  afterWrite?: (token: string) => void;
  /** 用当前 token 换一个新 token，失败时返回 null 或抛出。 */
  refresh: (currentToken: string) => Promise<string | null>;
  /** 用新 token 重放原来的请求。 */
  replay: (request: TRequest, token: string) => Promise<unknown>;
}

interface QueueEntry {
  resolve: (token?: string) => void;
  reject: (reason?: unknown) => void;
}

export interface RefreshableError<TRequest extends RetryableRequest> {
  response?: { status?: number };
  config: TRequest;
}

export function createTokenRefresh<TRequest extends RetryableRequest>(deps: TokenRefreshDeps<TRequest>) {
  let refreshing = false;
  let queue: QueueEntry[] = [];

  const flush = (error: unknown, token: string | null) => {
    queue.forEach(({ resolve, reject }) => (error ? reject(error) : resolve(token as string)));
    queue = [];
  };

  return async function onRejected(error: RefreshableError<TRequest>): Promise<unknown> {
    const { config } = error;
    if (error.response?.status !== 401 || config._retry) {
      throw error;
    }

    if (refreshing) {
      const token = await new Promise<string | undefined>((resolve, reject) => queue.push({ resolve, reject }));
      return deps.replay(config, token as string);
    }

    config._retry = true;
    refreshing = true;

    const current = deps.readToken();
    if (!current) {
      refreshing = false;
      throw error;
    }

    try {
      const fresh = await deps.refresh(current);
      if (!fresh) {
        refreshing = false;
        flush(new Error('Token refresh failed'), null);
        throw error;
      }
      deps.writeToken(fresh);
      deps.afterWrite?.(fresh);
      flush(null, fresh);
      refreshing = false;
      return deps.replay(config, fresh);
    } catch (refreshError) {
      refreshing = false;
      if (refreshError === error) throw error;
      flush(refreshError, null);
      throw refreshError;
    }
  };
}
