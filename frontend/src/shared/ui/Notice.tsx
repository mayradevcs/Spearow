import { showNotice, useNotice } from "../lib/notice";
import { useAutoDismiss } from "../lib/useAutoDismiss";

export function Notice() {
  const message = useNotice();
  useAutoDismiss(message, () => showNotice(null));

  return message ? (
    <p
      role="alert"
      className="fixed inset-x-4 bottom-4 z-[100] mx-auto max-w-sm rounded-sm border border-rose-400/40 bg-[#161C2B] px-4 py-3 text-center text-sm text-rose-200"
    >
      {message}
    </p>
  ) : null;
}
