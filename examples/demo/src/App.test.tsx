import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { it } from "vitest";
import App from "./App";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

it("renders without crashing", async () => {
  const div = document.createElement("div");
  const root = createRoot(div);
  await act(async () => {
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  });
  await act(async () => {
    root.unmount();
  });
});
