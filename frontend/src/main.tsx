import { StrictMode, type ComponentType } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { App } from "./app/App";
import { installImageFallback } from "./shared/lib/imageFallback";

// Imagens não saem arrastando (nada no site usa arrastar e soltar entre elementos).
document.addEventListener("dragstart", (event) => {
  if (event.target instanceof HTMLImageElement) event.preventDefault();
});

installImageFallback();

const root = createRoot(document.getElementById("root")!);

// Sandbox local (ignorado pelo git): o glob fica vazio quando a pasta não existe.
const [loadPreviewSandbox] =
  import.meta.env.DEV && window.location.pathname.startsWith("/preview")
    ? Object.values(
        import.meta.glob<{ PreviewSandbox: ComponentType }>(
          "./__dev__/PreviewSandbox.tsx"
        )
      )
    : [];

if (loadPreviewSandbox) {
  void loadPreviewSandbox().then(({ PreviewSandbox }) => {
    root.render(
      <StrictMode>
        <PreviewSandbox />
      </StrictMode>
    );
  });
} else {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
