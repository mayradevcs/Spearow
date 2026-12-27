import { StrictMode, type ComponentType } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { App } from "./app/App";
import { installImageFallback } from "./shared/lib/imageFallback";

document.addEventListener("dragstart", (event) => {
  if (event.target instanceof HTMLImageElement) event.preventDefault();
});

installImageFallback();

const root = createRoot(document.getElementById("root")!);

const [loadMockApp] =
  import.meta.env.DEV && import.meta.env.MODE === "mock"
    ? Object.values(import.meta.glob<{ MockApp: ComponentType }>("./__dev__/mock.tsx"))
    : [];

const render = (Root: ComponentType) =>
  root.render(
    <StrictMode>
      <Root />
    </StrictMode>
  );

if (loadMockApp) {
  void loadMockApp().then(({ MockApp }) => render(MockApp));
} else {
  render(App);
}
