import { useEffect, useSyncExternalStore } from "react";

let notice: string | null = null;
const listeners = new Set<() => void>();

export function showNotice(message: string | null) {
  notice = message;
  listeners.forEach((listener) => listener());
}

export function useNotice() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => notice
  );
}

export function useNoticeOnError(failed: boolean, message: string) {
  useEffect(() => {
    if (failed) showNotice(message);
  }, [failed, message]);
}
