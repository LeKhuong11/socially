"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { realtimeEvents } from "@/lib/realtime-events";

export function useNotifications<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const requests = useRef({ latest: 0 });

  const refresh = useCallback(async () => {
    const state = requests.current;
    const request = ++state.latest;
    setLoading(true);
    setFailed(false);
    try {
      const result = await load();
      if (request === state.latest) setData(result);
    } catch {
      if (request === state.latest) setFailed(true);
    } finally {
      if (request === state.latest) setLoading(false);
    }
  }, [load]);

  useEffect(() => {
    const state = requests.current;
    void refresh();
    window.addEventListener(realtimeEvents.notificationsChanged, refresh);
    return () => {
      state.latest++;
      window.removeEventListener(realtimeEvents.notificationsChanged, refresh);
    };
  }, [refresh]);

  return { data, loading, failed, refresh };
}
