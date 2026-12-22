import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { FabricImage } from 'fabric';
import ReactMultiCrop from '../src/ReactMultiCrop/ReactMultiCrop';
import '@testing-library/jest-dom';

test('test render', async () => {
  render(<ReactMultiCrop />);
  const buttons = screen.queryByRole('button');
  expect(buttons).toBeNull();
});

test('readonly mode', async () => {
  render(<ReactMultiCrop readonly />);
  const buttons = screen.queryByRole('button');
  expect(buttons).toBeNull();
});

test('Initial crop', async () => {
  render(
    <ReactMultiCrop
      readonly
      image="https://picsum.photos/800"
      width={800}
      height={800}
      record={{
        clippings: [
          {
            id: '1',
            rect: { x1: 0.0, y1: 0.0, x2: 0.2, y2: 0.2 },
            rectPx: {},
          },
        ],
      }}
    />,
  );
  const buttons = screen.queryByRole('button');
  expect(buttons).toBeNull();
});

test('Output Handler', async () => {
  render(
    <ReactMultiCrop
      readonly
      image="https://picsum.photos/800"
      width={800}
      height={800}
      input={{
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        onChange: function (value: any) {
          console.log(value);
          const newObject = value[0];
          if (newObject) {
            console.log(newObject);
            if (newObject.canvasElement) {
              console.log(newObject.canvasElement.toDataURL());
            }
          }
        },
      }}
      record={{
        clippings: [
          {
            id: '1',
            rect: { x1: 0.0, y1: 0.0, x2: 0.2, y2: 0.2 },
            rectPx: {},
          },
        ],
      }}
    />,
  );
  const buttons = screen.queryByRole('button');
  expect(buttons).toBeNull();
});

describe('single mount without StrictMode (preservation)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  function createFakeImage(): FabricImage {
    const element = document.createElement('canvas');
    element.width = 400;
    element.height = 400;
    return new FabricImage(element, { width: 400, height: 400 });
  }

  test('loads the image, renders record crops and calls input.onChange', async () => {
    const fakeImage = createFakeImage();
    const fromURL = jest.spyOn(FabricImage, 'fromURL').mockResolvedValue(fakeImage);
    const onChange = jest.fn();
    const ref = React.createRef<ReactMultiCrop>();

    render(
      <ReactMultiCrop
        ref={ref}
        image="https://picsum.photos/800"
        width={800}
        height={800}
        input={{ onChange }}
        record={{
          clippings: [
            {
              id: '1',
              rect: { x1: 0.0, y1: 0.0, x2: 0.2, y2: 0.2 },
              rectPx: {},
            },
          ],
        }}
      />,
    );

    // image loads
    await waitFor(() => expect(fromURL).toHaveBeenCalledTimes(1));
    await waitFor(() => {
      expect(ref.current?.state.canvas?.backgroundImage).toBe(fakeImage);
    });

    // record crops render
    await waitFor(() => {
      expect(ref.current?.state.canvas?.getObjects('rect')).toHaveLength(1);
    });
    const crop = ref.current?.state.canvas?.getObjects('rect')[0];
    expect(crop?.id).toBe('1');
    expect(crop?.left).toBeCloseTo(0);
    expect(crop?.width).toBeCloseTo(80);
    expect(crop?.height).toBeCloseTo(80);

    // input.onChange receives the crops
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    const output = onChange.mock.calls[onChange.mock.calls.length - 1][0];
    expect(output).toHaveLength(1);
    expect(output[0].id).toBe('1');
    expect(JSON.parse(output[0].rect)).toEqual({ x1: 0, y1: 0, x2: 0.2, y2: 0.2 });
  });
});

describe('interactions and prop updates (preservation)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  const record = {
    clippings: [
      {
        id: '1',
        rect: { x1: 0.0, y1: 0.0, x2: 0.2, y2: 0.2 },
        rectPx: {},
      },
    ],
  };

  function createFakeImage(): FabricImage {
    const element = document.createElement('canvas');
    element.width = 400;
    element.height = 400;
    return new FabricImage(element, { width: 400, height: 400 });
  }

  async function renderLoaded(props: Partial<React.ComponentProps<typeof ReactMultiCrop>> = {}) {
    jest.spyOn(FabricImage, 'fromURL').mockResolvedValue(createFakeImage());
    const ref = React.createRef<ReactMultiCrop>();
    const utils = render(
      <ReactMultiCrop
        ref={ref}
        image="https://picsum.photos/800"
        width={800}
        height={800}
        record={record}
        {...props}
      />,
    );
    await waitFor(() => {
      expect(ref.current?.state.canvas?.getObjects('rect')).toHaveLength(1);
    });
    const canvas = ref.current!.state.canvas!;
    return { ...utils, ref, canvas };
  }

  test('Delete key removes the selected crop', async () => {
    const onChange = jest.fn();
    const { container, canvas } = await renderLoaded({ input: { onChange } });
    canvas.setActiveObject(canvas.getObjects('rect')[0]);

    fireEvent.keyDown(container.querySelector('[tabindex]') as HTMLElement, { key: 'Delete' });

    expect(canvas.getObjects('rect')).toHaveLength(0);
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  test('double click on empty area adds a crop', async () => {
    const onChange = jest.fn();
    const { canvas } = await renderLoaded({ input: { onChange } });

    canvas.fire('mouse:dblclick', {
      pointer: { x: 300, y: 300 },
      absolutePointer: { x: 300, y: 300 },
    } as never);

    const rects = canvas.getObjects('rect');
    expect(rects).toHaveLength(2);
    expect(rects[1].left).toBe(300);
    expect(rects[1].top).toBe(300);
    expect(rects[1].width).toBe(100);
    expect(onChange.mock.calls[onChange.mock.calls.length - 1][0]).toHaveLength(2);
  });

  test('readonly locks crops and ignores double click and Delete', async () => {
    const { container, canvas } = await renderLoaded({ readonly: true });
    const crop = canvas.getObjects('rect')[0];
    expect(crop.lockMovementX).toBe(true);
    expect(crop.lockMovementY).toBe(true);
    expect(crop.lockScalingX).toBe(true);
    expect(crop.lockScalingY).toBe(true);

    canvas.fire('mouse:dblclick', {
      pointer: { x: 300, y: 300 },
      absolutePointer: { x: 300, y: 300 },
    } as never);
    canvas.setActiveObject(crop);
    fireEvent.keyDown(container.querySelector('[tabindex]') as HTMLElement, { key: 'Delete' });

    expect(canvas.getObjects('rect')).toHaveLength(1);
  });

  test('zoomLevel, width and height updates apply', async () => {
    jest.spyOn(FabricImage, 'fromURL').mockResolvedValue(createFakeImage());
    const ref = React.createRef<ReactMultiCrop>();
    const { rerender } = render(
      <ReactMultiCrop ref={ref} image="https://picsum.photos/800" width={800} height={800} />,
    );
    await waitFor(() => {
      expect(ref.current?.state.canvas?.backgroundImage).toBeTruthy();
    });
    const canvas = ref.current!.state.canvas!;

    rerender(
      <ReactMultiCrop
        ref={ref}
        image="https://picsum.photos/800"
        width={600}
        height={500}
        zoomLevel={1.5}
      />,
    );

    expect(canvas.getZoom()).toBe(1.5);
    expect(canvas.width).toBe(600);
    expect(canvas.height).toBe(500);
  });
});

describe('StrictMode (issue #2637)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('keeps a single Fabric canvas holding the background image', async () => {
    const element = document.createElement('canvas');
    element.width = 400;
    element.height = 400;
    const fakeImage = new FabricImage(element, { width: 400, height: 400 });
    const fromURL = jest.spyOn(FabricImage, 'fromURL').mockResolvedValue(fakeImage);
    const ref = React.createRef<ReactMultiCrop>();

    const { container } = render(
      <React.StrictMode>
        <ReactMultiCrop ref={ref} image="https://picsum.photos/800" width={800} height={800} />
      </React.StrictMode>,
    );

    await waitFor(() => expect(fromURL).toHaveBeenCalled());
    // exactly one Fabric wrapper around the <canvas>
    await waitFor(() => {
      expect(container.querySelectorAll('.canvas-container')).toHaveLength(1);
    });
    const wrapper = container.querySelector('.canvas-container') as HTMLElement;
    expect(wrapper.querySelectorAll('canvas#canvas')).toHaveLength(1);
    // live canvas holds the background image
    await waitFor(() => {
      expect(ref.current?.state.canvas?.backgroundImage).toBe(fakeImage);
    });
  });
});
describe('lifecycle cleanup (fix checks)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('unmount disposes the canvas', async () => {
    jest
      .spyOn(FabricImage, 'fromURL')
      .mockResolvedValue(
        new FabricImage(document.createElement('canvas'), { width: 400, height: 400 }),
      );
    const ref = React.createRef<ReactMultiCrop>();
    const { unmount } = render(
      <ReactMultiCrop ref={ref} image="https://picsum.photos/800" width={800} height={800} />,
    );
    await waitFor(() => expect(ref.current?.state.canvas?.backgroundImage).toBeTruthy());
    const canvas = ref.current!.state.canvas!;
    const dispose = jest.spyOn(canvas, 'dispose');

    unmount();

    expect(dispose).toHaveBeenCalledTimes(1);
  });

  test('a late fromURL result after unmount is ignored', async () => {
    let resolveImage!: Parameters<ConstructorParameters<typeof Promise<FabricImage>>[0]>[0];
    const fromURL = jest.spyOn(FabricImage, 'fromURL').mockReturnValue(
      new Promise<FabricImage>((resolve) => {
        resolveImage = resolve;
      }),
    );
    const ref = React.createRef<ReactMultiCrop>();
    const { unmount } = render(
      <ReactMultiCrop ref={ref} image="https://picsum.photos/800" width={800} height={800} />,
    );
    await waitFor(() => expect(fromURL).toHaveBeenCalled());
    const canvas = ref.current!.state.canvas!;
    const setZoom = jest.spyOn(canvas, 'setZoom');

    unmount();
    resolveImage(new FabricImage(document.createElement('canvas'), { width: 400, height: 400 }));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(canvas.backgroundImage).toBeUndefined();
    expect(setZoom).not.toHaveBeenCalled();
  });

  test('a rejected fromURL logs with console.error and does not throw', async () => {
    const error = new Error('load failed');
    const fromURL = jest.spyOn(FabricImage, 'fromURL').mockRejectedValue(error);
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(() => render(<ReactMultiCrop image="https://picsum.photos/800" />)).not.toThrow();
    await waitFor(() => expect(fromURL).toHaveBeenCalled());
    await waitFor(() => expect(consoleError).toHaveBeenCalledWith(error));
  });
});
