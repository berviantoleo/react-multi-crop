import { act } from '@testing-library/react';
import { renderCrop } from './helpers';

const COMPONENT_STYLE = {
  borderColor: 'red',
  cornerColor: 'blue',
  cornerSize: 20,
  cropBackgroundColor: 'green',
  cropBackgroundOpacity: 0.25,
  transparentCorners: false,
};

describe('style of added shapes (Requirement 4.2)', () => {
  const clipStyle = {
    borderColor: 'purple',
    cornerSize: 0,
    cropBackgroundOpacity: 0.9,
  };
  const record = {
    clippings: [{ id: 'a', rect: { x1: 0, y1: 0, x2: 0.5, y2: 0.5 }, style: clipStyle }],
  };

  it('addNew uses library defaults when no style is given', () => {
    const { instance, getRects } = renderCrop();
    act(() => instance.addNew());
    const [rect] = getRects();
    expect(rect.borderColor).toBe('black');
    expect(rect.cornerColor).toBe('black');
    expect(rect.cornerSize).toBe(13);
    expect(rect.fill).toBe('yellow');
    expect(rect.opacity).toBe(0.5);
    expect(rect.transparentCorners).toBe(true);
  });

  it('addNew uses the component style props', () => {
    const { instance, getRects } = renderCrop(COMPONENT_STYLE);
    act(() => instance.addNew());
    const [rect] = getRects();
    expect(rect.borderColor).toBe('red');
    expect(rect.cornerColor).toBe('blue');
    expect(rect.cornerSize).toBe(20);
    expect(rect.fill).toBe('green');
    expect(rect.opacity).toBe(0.25);
    expect(rect.transparentCorners).toBe(false);
  });

  it('addNew ignores the clip style of existing clippings', () => {
    const { instance, getRects } = renderCrop({ ...COMPONENT_STYLE, record });
    expect(getRects()).toHaveLength(1);
    act(() => instance.addNew());
    const rects = getRects();
    expect(rects).toHaveLength(2);
    const added = rects[1];
    expect(added.borderColor).toBe('red');
    expect(added.cornerSize).toBe(20);
    expect(added.opacity).toBe(0.25);
    // The existing clip keeps its own style.
    expect(rects[0].borderColor).toBe('purple');
    expect(rects[0].cornerSize).toBe(0);
  });

  it('double-click on empty canvas adds a shape with the component style', () => {
    const { getCanvas, getRects } = renderCrop(COMPONENT_STYLE);
    act(() => {
      getCanvas().fire('mouse:dblclick', {
        pointer: { x: 10, y: 10 },
        absolutePointer: { x: 10, y: 10 },
      } as never);
    });
    const [rect] = getRects();
    expect(rect).toBeDefined();
    expect(rect.left).toBe(10);
    expect(rect.borderColor).toBe('red');
    expect(rect.cornerSize).toBe(20);
    expect(rect.fill).toBe('green');
    expect(rect.opacity).toBe(0.25);
    expect(rect.transparentCorners).toBe(false);
  });

  it('double-click on a clipped shape duplicates it without the clip style', () => {
    const { getCanvas, getRects } = renderCrop({ ...COMPONENT_STYLE, record });
    const target = getRects()[0];
    act(() => {
      getCanvas().fire('mouse:dblclick', { target } as never);
    });
    const rects = getRects();
    expect(rects).toHaveLength(2);
    expect(rects[1].borderColor).toBe('red');
    expect(rects[1].cornerSize).toBe(20);
    expect(rects[1].opacity).toBe(0.25);
  });
});
