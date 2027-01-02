import { JSDOM } from "jsdom";
import { afterEach } from "bun:test";
import { MotionGlobalConfig } from "motion";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost/",
});

for (const key of Object.getOwnPropertyNames(dom.window)) {
  if (!(key in globalThis)) {
    Object.defineProperty(globalThis, key, {
      configurable: true,
      writable: true,
      value: (dom.window as unknown as Record<string, unknown>)[key],
    });
  }
}

if (!dom.window.PointerEvent) {
  class PointerEventPolyfill extends dom.window.MouseEvent {
    pointerId: number;
    pointerType: string;
    constructor(type: string, params: PointerEventInit = {}) {
      super(type, params);
      this.pointerId = params.pointerId ?? 0;
      this.pointerType = params.pointerType ?? "mouse";
    }
  }
  Object.defineProperty(dom.window, "PointerEvent", {
    value: PointerEventPolyfill,
    configurable: true,
    writable: true,
  });
}

Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  location: dom.window.location,
  history: dom.window.history,
  Event: dom.window.Event,
  CustomEvent: dom.window.CustomEvent,
  EventTarget: dom.window.EventTarget,
  KeyboardEvent: dom.window.KeyboardEvent,
  MouseEvent: dom.window.MouseEvent,
  FocusEvent: dom.window.FocusEvent,
  PointerEvent: dom.window.PointerEvent,
  AbortController: dom.window.AbortController,
  AbortSignal: dom.window.AbortSignal,
});

if (!globalThis.requestAnimationFrame) {
  globalThis.requestAnimationFrame = (cb) =>
    setTimeout(() => cb(performance.now()), 0) as unknown as number;
}
if (!globalThis.cancelAnimationFrame) {
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
}

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

if (typeof globalThis.IntersectionObserver === "undefined") {
  globalThis.IntersectionObserver = class IntersectionObserver {
    readonly root = null;
    readonly rootMargin = "0px";
    readonly thresholds = [0];
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  };
}

require("@testing-library/jest-dom");

MotionGlobalConfig.skipAnimations = true;

if (globalThis.Element?.prototype && "animate" in globalThis.Element.prototype) {
  Object.defineProperty(globalThis.Element.prototype, "animate", {
    value: undefined,
    configurable: true,
    writable: true,
  });
}

const { cleanup } = await import("@testing-library/react");
const { showNotice } = await import("../src/shared/lib/notice");
afterEach(() => {
  sessionStorage.clear();
  cleanup();
  showNotice(null);
});
