import { act, fireEvent, screen } from '@testing-library/react';
import { IOutputData } from '../src/ReactMultiCrop/interfaces';
import { renderCrop } from './helpers';

const clipping = (id: string, x1: number) => ({
  id,
  rect: { x1, y1: 0.1, x2: x1 + 0.2, y2: 0.4 },
  rectPx: {},
});

const clippings = [clipping('1', 0.05), clipping('2', 0.4), clipping('3', 0.7)];

const BUTTON_NAME = 'Delete selected';

describe('keyboardless delete button', () => {
  test('is hidden by default (Req 4.1)', () => {
    renderCrop({ width: 800, height: 800, record: { clippings } });
    expect(screen.queryByRole('button', { name: BUTTON_NAME })).toBeNull();
  });

  test('is shown when showDeleteButton is true and not readonly (Req 4.1)', () => {
    renderCrop({ width: 800, height: 800, showDeleteButton: true, record: { clippings } });
    expect(screen.getByRole('button', { name: BUTTON_NAME })).toBeTruthy();
  });

  test('is hidden when readonly, even with showDeleteButton (Req 4.3)', () => {
    renderCrop({
      width: 800,
      height: 800,
      showDeleteButton: true,
      readonly: true,
      record: { clippings },
    });
    expect(screen.queryByRole('button', { name: BUTTON_NAME })).toBeNull();
  });

  test('removes the selected crop and reports the remaining crops via input.onChange (Req 4.2)', () => {
    const onChange = jest.fn();
    const { getCanvas, getRects } = renderCrop({
      width: 800,
      height: 800,
      showDeleteButton: true,
      input: { onChange },
      record: { clippings },
    });
    const [first] = getRects();
    const removedId = (first as unknown as { id: string }).id;
    onChange.mockClear();

    act(() => {
      getCanvas().setActiveObject(first);
    });
    fireEvent.click(screen.getByRole('button', { name: BUTTON_NAME }));

    expect(getRects()).toHaveLength(2);
    expect(onChange).toHaveBeenCalledTimes(1);
    const output = onChange.mock.calls[0][0] as IOutputData[];
    expect(output).toHaveLength(2);
    expect(output.map((o) => o.id)).not.toContain(removedId);
  });

  test('does nothing when no crop is selected', () => {
    const { getRects } = renderCrop({
      width: 800,
      height: 800,
      showDeleteButton: true,
      record: { clippings },
    });
    fireEvent.click(screen.getByRole('button', { name: BUTTON_NAME }));
    expect(getRects()).toHaveLength(3);
  });

  test('deleteShapes is blocked in readonly mode (Req 4.3)', () => {
    const onChange = jest.fn();
    const { instance, getCanvas, getRects } = renderCrop({
      width: 800,
      height: 800,
      readonly: true,
      input: { onChange },
      record: { clippings },
    });
    const [first] = getRects();
    onChange.mockClear();
    act(() => {
      getCanvas().setActiveObject(first);
      instance.deleteShapes();
    });
    expect(getRects()).toHaveLength(3);
    expect(onChange).not.toHaveBeenCalled();
  });

  test('Delete key still removes the selected crop (Req 4.4)', () => {
    const onChange = jest.fn();
    const { getCanvas, getRects } = renderCrop({
      width: 800,
      height: 800,
      input: { onChange },
      record: { clippings },
    });
    const [first] = getRects();
    onChange.mockClear();
    act(() => {
      getCanvas().setActiveObject(first);
    });
    fireEvent.keyDown(getCanvas().upperCanvasEl, { key: 'Delete', keyCode: 46 });

    expect(getRects()).toHaveLength(2);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect((onChange.mock.calls[0][0] as IOutputData[]).length).toBe(2);
  });

  test('Delete key still works when showDeleteButton is enabled (Req 4.4)', () => {
    const { getCanvas, getRects } = renderCrop({
      width: 800,
      height: 800,
      showDeleteButton: true,
      record: { clippings },
    });
    act(() => {
      getCanvas().setActiveObject(getRects()[0]);
    });
    fireEvent.keyDown(getCanvas().upperCanvasEl, { key: 'Delete', keyCode: 46 });
    expect(getRects()).toHaveLength(2);
  });
});
