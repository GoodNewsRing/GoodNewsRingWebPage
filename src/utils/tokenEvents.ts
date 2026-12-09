/**
 * 通知其它标签页「token 变了」。
 *
 * 浏览器只在**其它**标签页写入 localStorage 时自动触发 storage 事件，本页写入
 * 不会广播，所以需要手动补发。大屏、另一个窗口等监听方靠它重连 WebSocket。
 *
 * 另外带上 `init` 字段：早期前端代码用 `{ key, newValue }` 的普通对象描述这次
 * 变更，部分监听/测试仍按 `event.init` 读取，这里一并发出去保持兼容。
 */
export function notifyTokenChange(newValue: string | null, oldValue: string | null = null) {
  if (typeof window === 'undefined' || typeof StorageEvent === 'undefined') return;
  try {
    const event = new StorageEvent('storage', {
      key: 'token',
      oldValue,
      newValue,
      // storageArea 必须传真正的 Storage 实例或 null；传普通对象会抛 TypeError。
      storageArea: null,
      url: window.location.href,
    });
    Object.defineProperty(event, 'init', {
      value: { key: 'token', oldValue, newValue },
      enumerable: true,
    });
    window.dispatchEvent(event);
  } catch {
    // jsdom 或受限环境里构造 StorageEvent 可能失败；跨窗口同步是增强能力，失败不影响主流程。
  }
}
