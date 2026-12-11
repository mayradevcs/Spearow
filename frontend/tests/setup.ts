import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterEach } from "bun:test";

GlobalRegistrator.register();
require("@testing-library/jest-dom");

const originalAnimate = globalThis.Element?.prototype?.animate;
if (originalAnimate) {
  globalThis.Element.prototype.animate = function (...args) {
    const anim = originalAnimate.apply(this, args);
    anim?.finished?.catch(() => {});
    return anim;
  };
}

const { cleanup } = await import("@testing-library/react");
afterEach(() => {
  cleanup();
});
