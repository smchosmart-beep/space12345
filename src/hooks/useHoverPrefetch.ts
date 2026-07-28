import { useRef, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";

/**
 * 호버/포커스 시 200ms 디바운스 프리페치. onMouseEnter/onFocus에서 호출하고
 * onMouseLeave/onBlur에서 cancel 반환값을 호출하면 폭주하지 않는다.
 */
export function useHoverPrefetch() {
  const qc = useQueryClient();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  const prefetch = useCallback(
    (queryKey: readonly unknown[], queryFn: () => Promise<unknown>, delay = 200) => {
      clear();
      timer.current = setTimeout(() => {
        qc.prefetchQuery({ queryKey: queryKey as unknown[], queryFn });
      }, delay);
    },
    [qc, clear],
  );

  return { prefetch, cancel: clear };
}
