// jsdom has no canvas implementation. Provide a no-op 2D context so Fabric can initialize.
const createContext = (canvas: HTMLCanvasElement) => {
  const state: Record<string, unknown> = { canvas };
  return new Proxy(state, {
    get(target, prop: string) {
      if (prop in target) return target[prop];
      if (prop === "measureText") return () => ({ width: 0 });
      if (prop === "getImageData" || prop === "createImageData") {
        return (w = 1, h = 1) => ({
          data: new Uint8ClampedArray(w * h * 4),
          width: w,
          height: h,
        });
      }
      if (
        prop === "createLinearGradient" ||
        prop === "createRadialGradient" ||
        prop === "createPattern"
      ) {
        return () => ({ addColorStop: () => undefined });
      }
      return () => undefined;
    },
    set(target, prop: string, value) {
      target[prop] = value;
      return true;
    },
  });
};

HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement) {
  return createContext(this);
} as unknown as HTMLCanvasElement["getContext"];
