import { renderCrop } from './helpers';

describe('non-responsive mode (Req 6.5)', () => {
  const originalResizeObserver = (globalThis as { ResizeObserver?: unknown }).ResizeObserver;
  let created: number;

  beforeEach(() => {
    created = 0;
    (globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
      constructor() {
        created += 1;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  });

  afterEach(() => {
    (globalThis as { ResizeObserver?: unknown }).ResizeObserver = originalResizeObserver;
  });

  const check = (responsive?: boolean) => {
    const { container, getCanvas } = renderCrop({
      width: 640,
      height: 480,
      ...(responsive === undefined ? {} : { responsive }),
    });
    const canvas = getCanvas();
    expect(canvas.getWidth()).toBe(640);
    expect(canvas.getHeight()).toBe(480);

    const flex = container.querySelector('#canvas-wrapper > div') as HTMLElement;
    expect(flex.style.width).toBe('640px');
    expect(flex.style.height).toBe('480px');
    expect(created).toBe(0);
  };

  test('responsive omitted: uses width/height props and creates no ResizeObserver', () => {
    check();
  });

  test('responsive false: uses width/height props and creates no ResizeObserver', () => {
    check(false);
  });
});
