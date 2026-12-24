import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { App } from "./app/App";

const root = createRoot(document.getElementById("root")!);

if (import.meta.env.DEV && window.location.pathname.startsWith("/preview")) {
  import("./__dev__/PreviewSandbox").then(({ PreviewSandbox }) => {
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
