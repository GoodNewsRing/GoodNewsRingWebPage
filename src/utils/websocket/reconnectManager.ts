/**
 * WebSocket 重连管理器
 * 实现指数退避重连策略
 */

export interface ReconnectConfig {
  initialDelay: number;      // 初始延迟（毫秒），默认 1000
  maxDelay: number;          // 最大延迟（毫秒），默认 30000
  multiplier: number;        // 延迟倍数，默认 2
  maxRetries?: number;       // 最大重试次数，undefined 表示无限
  jitter?: boolean;          // 是否添加随机抖动，默认 true
}

export const DEFAULT_RECONNECT_CONFIG: ReconnectConfig = {
  initialDelay: 1000,
  maxDelay: 30000,
  multiplier: 2,
  jitter: true,
};

export interface ReconnectState {
  attempt: number;
  nextRetryIn: number | null;
  isReconnecting: boolean;
  lastAttemptTime: number | null;
}

export type ReconnectCallback = () => void;

/**
 * 计算指数退避延迟
 */
export function calculateBackoffDelay(
  attempt: number,
  config: ReconnectConfig
): number {
  const { initialDelay, maxDelay, multiplier, jitter = true } = config;
  
  // 计算基础延迟: initialDelay * multiplier^attempt
  const baseDelay = initialDelay * Math.pow(multiplier, attempt);
  
  // 限制在最大延迟内
  let delay = Math.min(baseDelay, maxDelay);
  
  // 添加随机抖动 (±10%)
  if (jitter) {
    const jitterRange = delay * 0.1;
    delay = delay + (Math.random() * 2 - 1) * jitterRange;
  }
  
  return Math.round(delay);
}

/**
 * 重连管理器类
 */
export class ReconnectManager {
  private config: ReconnectConfig;
  private attempt: number = 0;
  private timerId: ReturnType<typeof setTimeout> | null = null;
  private isManualDisconnect: boolean = false;
  private onReconnect: ReconnectCallback | null = null;
  private nextRetryTime: number | null = null;

  constructor(config: Partial<ReconnectConfig> = {}) {
    this.config = { ...DEFAULT_RECONNECT_CONFIG, ...config };
  }

  /**
   * 设置重连回调
   */
  setReconnectCallback(callback: ReconnectCallback): void {
    this.onReconnect = callback;
  }

  /**
   * 标记为手动断开（不自动重连）
   */
  markManualDisconnect(): void {
    this.isManualDisconnect = true;
    this.cancel();
  }

  /**
   * 重置手动断开标记
   */
  clearManualDisconnect(): void {
    this.isManualDisconnect = false;
  }

  /**
   * 调度重连
   * @returns 是否成功调度（如果是手动断开或超过最大重试次数则返回 false）
   */
  scheduleReconnect(): boolean {
    // 手动断开，或还没有可调用的重连回调时，不调度。
    if (this.isManualDisconnect || !this.onReconnect) {
      return false;
    }

    // 检查是否超过最大重试次数
    if (this.config.maxRetries !== undefined && this.attempt >= this.config.maxRetries) {
      return false;
    }

    // 取消之前的定时器
    this.cancel();

    // 计算延迟。回调已在上方确认存在，收进局部变量后定时器里无需再判空。
    const delay = calculateBackoffDelay(this.attempt, this.config);
    const reconnect = this.onReconnect;
    this.nextRetryTime = Date.now() + delay;

    // 设置定时器
    this.timerId = setTimeout(() => {
      this.attempt++;
      this.nextRetryTime = null;
      reconnect();
    }, delay);

    return true;
  }

  /**
   * 取消重连
   */
  cancel(): void {
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.nextRetryTime = null;
  }

  /**
   * 重置状态（连接成功后调用）
   */
  reset(): void {
    this.cancel();
    this.attempt = 0;
    this.isManualDisconnect = false;
  }

  /**
   * 获取当前状态
   */
  getState(): ReconnectState {
    return {
      attempt: this.attempt,
      nextRetryIn: this.nextRetryTime ? Math.max(0, this.nextRetryTime - Date.now()) : null,
      isReconnecting: this.timerId !== null,
      lastAttemptTime: this.nextRetryTime ? this.nextRetryTime - calculateBackoffDelay(this.attempt, this.config) : null,
    };
  }

  /**
   * 获取当前重试次数
   */
  getAttempt(): number {
    return this.attempt;
  }

  /**
   * 获取下次重试剩余时间（毫秒）
   */
  getNextRetryIn(): number | null {
    if (this.nextRetryTime === null) {
      return null;
    }
    return Math.max(0, this.nextRetryTime - Date.now());
  }

  /**
   * 是否正在等待重连
   */
  isWaitingToReconnect(): boolean {
    return this.timerId !== null;
  }

  /**
   * 是否是手动断开
   */
  isManuallyDisconnected(): boolean {
    return this.isManualDisconnect;
  }

  /**
   * 立即重连（跳过等待）
   */
  reconnectNow(): void {
    this.cancel();
    this.isManualDisconnect = false;
    if (this.onReconnect) {
      this.attempt++;
      this.onReconnect();
    }
  }

  /**
   * 更新配置
   */
  updateConfig(config: Partial<ReconnectConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * 获取配置
   */
  getConfig(): ReconnectConfig {
    return { ...this.config };
  }
}
