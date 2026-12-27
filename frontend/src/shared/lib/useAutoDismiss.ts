import { useEffect, useRef } from "react";

const NOTICE_MS = 5000;

export function useAutoDismiss(notice: unknown, dismiss: () => void) {
  const latest = useRef(dismiss);
  latest.current = dismiss;

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => latest.current(), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);
}
