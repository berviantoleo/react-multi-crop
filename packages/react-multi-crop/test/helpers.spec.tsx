import { Rect } from 'fabric';
import { renderCrop } from './helpers';

describe('renderCrop helper', () => {
  test('creates a Fabric canvas and returns Rect objects for each clipping', () => {
    const { getRects, getCanvas } = renderCrop({
      width: 800,
      height: 800,
      record: {
        clippings: [
          { id: '1', rect: { x1: 0, y1: 0, x2: 0.2, y2: 0.2 }, rectPx: {} },
          { id: '2', rect: { x1: 0.3, y1: 0.3, x2: 0.5, y2: 0.5 }, rectPx: {} },
        ],
      },
    });
    expect(getCanvas()).toBeDefined();
    const rects = getRects();
    expect(rects).toHaveLength(2);
    expect(rects[0]).toBeInstanceOf(Rect);
  });
});
