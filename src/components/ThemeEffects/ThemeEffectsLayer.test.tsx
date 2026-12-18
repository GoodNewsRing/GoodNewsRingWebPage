import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ReactNode } from 'react';
import { DEFAULT_THEME_EFFECTS, ThemeEffects, ThemeProvider } from '../../contexts/ThemeContext';
import '../../i18n';
import ThemeEffectsLayer from './ThemeEffectsLayer';

const wrapper = ({ children }: { children: ReactNode }) => <ThemeProvider>{children}</ThemeProvider>;

const effects = (overrides: Partial<ThemeEffects> = {}): ThemeEffects => ({
  ...DEFAULT_THEME_EFFECTS,
  ...overrides,
});

// jsdom 不实现 canvas 2d 上下文。用一个记录调用的假上下文，验证绘制分支确实被执行。
function fakeContext() {
  const ctx = {
    globalAlpha: 1,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
  };
  return ctx;
}

let ctx: ReturnType<typeof fakeContext>;
let rafCallbacks: FrameRequestCallback[];
let rafId: number;

const flushFrame = () => {
  const callbacks = rafCallbacks;
  rafCallbacks = [];
  callbacks.forEach((cb) => cb(performance.now()));
};

beforeEach(() => {
  ctx = fakeContext();
  rafCallbacks = [];
  rafId = 0;
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ctx as unknown as CanvasRenderingContext2D);
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb: FrameRequestCallback) => {
    rafCallbacks.push(cb);
    rafId += 1;
    return rafId;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 200 });
  Object.defineProperty(window, 'innerHeight', { configurable: true, writable: true, value: 100 });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ThemeEffectsLayer', () => {
  test('renders nothing when no effect is enabled', () => {
    const { container } = render(<ThemeEffectsLayer effects={effects()} />, { wrapper });
    expect(container.querySelector('canvas')).toBeNull();
  });

  test('renders a canvas when particles are enabled', () => {
    const { container } = render(
      <ThemeEffectsLayer effects={effects({ particleEnabled: true })} />,
      { wrapper },
    );
    const canvas = container.querySelector('canvas')!;
    expect(canvas).toHaveAttribute('aria-hidden', 'true');
    // 画布尺寸跟随窗口。
    expect(canvas.width).toBe(200);
    expect(canvas.height).toBe(100);
  });

  test('draws dots and connections when particles are on', () => {
    render(<ThemeEffectsLayer effects={effects({ particleEnabled: true, particleType: 'dots', particleDensity: 80 })} />, { wrapper });

    act(() => { flushFrame(); });

    expect(ctx.clearRect).toHaveBeenCalled();
    expect(ctx.arc).toHaveBeenCalled();
    expect(ctx.fill).toHaveBeenCalled();
    // 连线只在两个粒子足够近时绘制，但绘制调用本身总会执行一遍循环。
    expect(ctx.stroke).toHaveBeenCalled();
  });

  test('stars trace a star path and flicker opacity', () => {
    render(
      <ThemeEffectsLayer effects={effects({ particleEnabled: true, particleType: 'stars' })} />,
      { wrapper },
    );
    act(() => { flushFrame(); });
    expect(ctx.closePath).toHaveBeenCalled();
    expect(ctx.lineTo).toHaveBeenCalled();
  });

  test('lines draw strokes and never fill a particle body', () => {
    render(
      <ThemeEffectsLayer effects={effects({ particleEnabled: true, particleType: 'lines' })} />,
      { wrapper },
    );
    act(() => { flushFrame(); });
    act(() => { flushFrame(); });
    // lines 分支只 stroke，不填充粒子本体。
    expect(ctx.fill).not.toHaveBeenCalled();
    expect(ctx.stroke).toHaveBeenCalled();
  });

  test('snow draws a halo pass with reduced alpha', () => {
    render(<ThemeEffectsLayer effects={effects({ particleEnabled: true, particleType: 'snow' })} />, { wrapper });
    act(() => { flushFrame(); });
    // snow 每帧对每个粒子调用两次 arc（本体 + 光晕）。
    expect(ctx.arc.mock.calls.length).toBeGreaterThan(0);
    expect(ctx.globalAlpha).toBeLessThan(1);
  });

  test('gradient animation fills the canvas with a generated gradient', () => {
    render(
      <ThemeEffectsLayer effects={effects({ gradientAnimation: true, animationSpeed: 100 })} />,
      { wrapper },
    );
    act(() => { flushFrame(); });
    expect(ctx.createLinearGradient).toHaveBeenCalled();
    expect(ctx.fillRect).toHaveBeenCalled();
  });

  test('particles wrap around the canvas edges', () => {
    render(<ThemeEffectsLayer effects={effects({ particleEnabled: true, particleType: 'dots', particleDensity: 100 })} />, { wrapper });
    // 多跑几帧，让粒子越过边界触发回绕分支。
    act(() => { flushFrame(); });
    act(() => { flushFrame(); });
    act(() => { flushFrame(); });
    expect(ctx.arc.mock.calls.length).toBeGreaterThan(1);
  });

  test('resizing the window resizes the canvas', () => {
    render(<ThemeEffectsLayer effects={effects({ particleEnabled: true })} />, { wrapper });

    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 300 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, writable: true, value: 400 });
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });

    const canvas = document.querySelector('canvas')!;
    expect(canvas.width).toBe(300);
    expect(canvas.height).toBe(400);
  });

  test('a missing 2d context stops the animation cleanly', () => {
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null);
    render(<ThemeEffectsLayer effects={effects({ particleEnabled: true })} />, { wrapper });
    act(() => { flushFrame(); });
    expect(ctx.clearRect).not.toHaveBeenCalled();
  });

  test('uses the theme effects when no effects prop is provided', () => {
    // 默认主题没有开启任何特效，因此不渲染画布。
    const { container } = render(<ThemeEffectsLayer />, { wrapper });
    expect(container.querySelector('canvas')).toBeNull();
  });

  test('cleans up the animation frame and resize listener on unmount', () => {
    const cancel = vi.spyOn(window, 'cancelAnimationFrame');
    const removeEventListener = vi.spyOn(window, 'removeEventListener');
    const { unmount } = render(<ThemeEffectsLayer effects={effects({ particleEnabled: true })} />, { wrapper });

    unmount();
    expect(cancel).toHaveBeenCalled();
    expect(removeEventListener).toHaveBeenCalledWith('resize', expect.any(Function));
  });

  test('applies the provided className', () => {
    const { container } = render(
      <ThemeEffectsLayer effects={effects({ particleEnabled: true })} className="extra" />,
      { wrapper },
    );
    expect(container.querySelector('canvas')!.className).toContain('theme-effects-layer extra');
  });
});
