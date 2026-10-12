/**
 * 重连管理器测试
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fc from 'fast-check';
import {
  calculateBackoffDelay,
  ReconnectManager,
  ReconnectConfig,
  DEFAULT_RECONNECT_CONFIG,
} from './reconnectManager';

describe('reconnectManager', () => {
  describe('calculateBackoffDelay', () => {
    it('should calculate correct delay for attempt 0', () => {
      const config: ReconnectConfig = {
        initialDelay: 1000,
        maxDelay: 30000,
        multiplier: 2,
        jitter: false,
      };
      
      const delay = calculateBackoffDelay(0, config);
      expect(delay).toBe(1000);
    });

    it('should calculate correct delay for attempt 1', () => {
      const config: ReconnectConfig = {
        initialDelay: 1000,
        maxDelay: 30000,
        multiplier: 2,
        jitter: false,
      };
      
      const delay = calculateBackoffDelay(1, config);
      expect(delay).toBe(2000);
    });

    it('should respect maxDelay', () => {
      const config: ReconnectConfig = {
        initialDelay: 1000,
        maxDelay: 5000,
        multiplier: 2,
        jitter: false,
      };
      
      const delay = calculateBackoffDelay(10, config);
      expect(delay).toBe(5000);
    });

    it('should add jitter when enabled', () => {
      const config: ReconnectConfig = {
        initialDelay: 1000,
        maxDelay: 30000,
        multiplier: 2,
        jitter: true,
      };
      
      // 运行多次，检查是否有变化
      const delays = new Set<number>();
      for (let i = 0; i < 100; i++) {
        delays.add(calculateBackoffDelay(0, config));
      }
      
      // 应该有多个不同的值（由于抖动）
      expect(delays.size).toBeGreaterThan(1);
    });

    // Property: 指数退避正确性
    it('Property: exponential backoff correctness', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 20 }),
          fc.integer({ min: 100, max: 5000 }),
          fc.integer({ min: 10000, max: 60000 }),
          fc.integer({ min: 1, max: 3 }),
          (attempt, initialDelay, maxDelay, multiplier) => {
            const config: ReconnectConfig = {
              initialDelay,
              maxDelay,
              multiplier,
              jitter: false,
            };
            
            const delay = calculateBackoffDelay(attempt, config);
            const expected = Math.min(initialDelay * Math.pow(multiplier, attempt), maxDelay);
            
            return (
              delay === expected &&
              delay >= initialDelay &&
              delay <= maxDelay
            );
          }
        ),
        { numRuns: 100 }
      );
    });

    // Property: 延迟始终在有效范围内
    it('Property: delay is always within valid range', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 100 }),
          fc.integer({ min: 100, max: 5000 }),
          fc.integer({ min: 5000, max: 60000 }),
          fc.integer({ min: 1, max: 4 }),
          fc.boolean(),
          (attempt, initialDelay, maxDelay, multiplier, jitter) => {
            const config: ReconnectConfig = {
              initialDelay,
              maxDelay,
              multiplier,
              jitter,
            };
            
            const delay = calculateBackoffDelay(attempt, config);
            
            // 考虑抖动，允许 ±10% 的范围
            const minAllowed = jitter ? initialDelay * 0.9 : initialDelay;
            const maxAllowed = jitter ? maxDelay * 1.1 : maxDelay;
            
            return delay >= minAllowed && delay <= maxAllowed;
          }
        ),
        { numRuns: 100 }
      );
    });

    // Property: 延迟随尝试次数单调递增（直到达到最大值）
    it('Property: delay increases monotonically until max', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 100, max: 2000 }),
          fc.integer({ min: 10000, max: 60000 }),
          fc.integer({ min: 1, max: 3 }),
          (initialDelay, maxDelay, multiplier) => {
            const config: ReconnectConfig = {
              initialDelay,
              maxDelay,
              multiplier,
              jitter: false,
            };
            
            let prevDelay = 0;
            for (let attempt = 0; attempt < 20; attempt++) {
              const delay = calculateBackoffDelay(attempt, config);
              if (delay < maxDelay) {
                if (delay < prevDelay) {
                  return false;
                }
              }
              prevDelay = delay;
            }
            return true;
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe('ReconnectManager', () => {
    let manager: ReconnectManager;

    beforeEach(() => {
      vi.useFakeTimers();
      manager = new ReconnectManager({
        initialDelay: 1000,
        maxDelay: 10000,
        multiplier: 2,
        jitter: false,
      });
    });

    afterEach(() => {
      manager.cancel();
      vi.useRealTimers();
    });

    it('should schedule reconnect', () => {
      const callback = vi.fn();
      manager.setReconnectCallback(callback);
      
      const scheduled = manager.scheduleReconnect();
      expect(scheduled).toBe(true);
      expect(manager.isWaitingToReconnect()).toBe(true);
      
      vi.advanceTimersByTime(1000);
      expect(callback).toHaveBeenCalledTimes(1);
    });

    it('should not reconnect when manually disconnected', () => {
      const callback = vi.fn();
      manager.setReconnectCallback(callback);
      manager.markManualDisconnect();
      
      const scheduled = manager.scheduleReconnect();
      expect(scheduled).toBe(false);
      expect(manager.isWaitingToReconnect()).toBe(false);
    });

    it('should respect maxRetries', () => {
      const managerWithLimit = new ReconnectManager({
        initialDelay: 100,
        maxDelay: 1000,
        multiplier: 2,
        maxRetries: 3,
        jitter: false,
      });
      
      const callback = vi.fn();
      managerWithLimit.setReconnectCallback(callback);
      
      // 模拟 3 次重试
      for (let i = 0; i < 3; i++) {
        managerWithLimit.scheduleReconnect();
        vi.runAllTimers();
      }
      
      // 第 4 次应该失败
      const scheduled = managerWithLimit.scheduleReconnect();
      expect(scheduled).toBe(false);
    });

    it('should reset state', () => {
      manager.scheduleReconnect();
      vi.advanceTimersByTime(500);
      
      manager.reset();
      
      expect(manager.getAttempt()).toBe(0);
      expect(manager.isWaitingToReconnect()).toBe(false);
      expect(manager.isManuallyDisconnected()).toBe(false);
    });

    it('should cancel scheduled reconnect', () => {
      const callback = vi.fn();
      manager.setReconnectCallback(callback);
      
      manager.scheduleReconnect();
      manager.cancel();
      
      vi.advanceTimersByTime(10000);
      expect(callback).not.toHaveBeenCalled();
    });

    it('should reconnect immediately when requested', () => {
      const callback = vi.fn();
      manager.setReconnectCallback(callback);

      manager.reconnectNow();

      expect(callback).toHaveBeenCalledTimes(1);
    });

    it('立即重连会取消已排期的定时器，回调只触发一次', () => {
      const callback = vi.fn();
      manager.setReconnectCallback(callback);
      manager.scheduleReconnect();

      manager.reconnectNow();
      vi.advanceTimersByTime(10000);

      expect(callback).toHaveBeenCalledTimes(1);
      expect(manager.getAttempt()).toBe(1);
    });

    it('should track attempt count', () => {
      const callback = vi.fn();
      manager.setReconnectCallback(callback);
      
      expect(manager.getAttempt()).toBe(0);
      
      manager.scheduleReconnect();
      vi.runAllTimers();
      expect(manager.getAttempt()).toBe(1);
      
      manager.scheduleReconnect();
      vi.runAllTimers();
      expect(manager.getAttempt()).toBe(2);
    });

    it('should return correct state', () => {
      const state = manager.getState();

      expect(state.attempt).toBe(0);
      expect(state.isReconnecting).toBe(false);
      expect(state.nextRetryIn).toBeNull();
      expect(state.lastAttemptTime).toBeNull();
    });

    it('等待重连期间报告剩余时间和上次尝试时间', () => {
      manager.setReconnectCallback(vi.fn());
      manager.scheduleReconnect();

      const state = manager.getState();
      expect(state.isReconnecting).toBe(true);
      expect(state.nextRetryIn).toBe(1000);
      // 首次尝试的退避延迟就是 initialDelay。
      expect(state.lastAttemptTime).toBe(Date.now());
    });

    it('没有排期时下次重试时间为空，排期后给出剩余毫秒', () => {
      expect(manager.getNextRetryIn()).toBeNull();

      manager.setReconnectCallback(vi.fn());
      manager.scheduleReconnect();
      expect(manager.getNextRetryIn()).toBe(1000);

      vi.advanceTimersByTime(400);
      expect(manager.getNextRetryIn()).toBe(600);
    });

    it('还没有注册回调时不调度重连', () => {
      expect(manager.scheduleReconnect()).toBe(false);

      vi.advanceTimersByTime(10000);
      expect(manager.getAttempt()).toBe(0);
      expect(manager.isWaitingToReconnect()).toBe(false);
    });

    it('没有设置回调时立即重连只清除手动断开标记，不增加尝试次数', () => {
      manager.markManualDisconnect();
      manager.scheduleReconnect();

      manager.reconnectNow();

      expect(manager.isManuallyDisconnected()).toBe(false);
      expect(manager.isWaitingToReconnect()).toBe(false);
      expect(manager.getAttempt()).toBe(0);
    });

    it('should update config', () => {
      manager.updateConfig({ maxDelay: 5000 });
      
      const config = manager.getConfig();
      expect(config.maxDelay).toBe(5000);
      expect(config.initialDelay).toBe(1000); // 保持不变
    });

    it('should clear manual disconnect flag', () => {
      manager.markManualDisconnect();
      expect(manager.isManuallyDisconnected()).toBe(true);
      
      manager.clearManualDisconnect();
      expect(manager.isManuallyDisconnected()).toBe(false);
    });
  });
});
