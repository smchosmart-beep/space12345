import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

type ChangeHandler = () => void;

/**
 * 특정 테이블/필터에 대한 postgres_changes 구독. 이벤트 발생 시 지정한 쿼리 키를 invalidate.
 * enabled=false 이면 구독하지 않음.
 */
export function useRealtimeInvalidate(opts: {
  channel: string;
  table: string;
  filter?: string;
  invalidateKeys: readonly (readonly unknown[])[];
  enabled?: boolean;
  onEvent?: ChangeHandler;
}) {
  const { channel, table, filter, invalidateKeys, enabled = true, onEvent } = opts;
  const qc = useQueryClient();

  useEffect(() => {
    if (!enabled) return;
    const ch = supabase
      .channel(channel)
      .on(
        "postgres_changes" as never,
        { event: "*", schema: "public", table, ...(filter ? { filter } : {}) } as never,
        () => {
          for (const key of invalidateKeys) {
            qc.invalidateQueries({ queryKey: key as unknown[] });
          }
          onEvent?.();
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [channel, table, filter, enabled, qc, onEvent, invalidateKeys]);
}
