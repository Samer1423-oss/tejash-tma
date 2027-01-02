import { useCallback, useEffect, useRef, useState } from 'react';
import { emptyState, type State } from '../shared/types.ts';
import { confirmAction, inTelegram, initData, tg } from './telegram.ts';

const CONFLICT = 'Yuborilmay qolgan o‘zgarishlar bor, serverdagi ma’lumot esa boshqa qurilmada yangilangan. Shu qurilmadagisi saqlansinmi? (Bekor qilinsa, serverdagisi olinadi.)';

export type Mutate = (change: (s: State) => State) => void;
export type Status = 'demo' | 'saved' | 'saving' | 'offline' | 'auth' | 'locked';

// VITE_LOCAL_ONLY=1 (GitHub Pages): server yo‘q, ma’lumot faqat qurilmada saqlanadi
export const serverMode = inTelegram && !import.meta.env.VITE_LOCAL_ONLY;
const KEY = `tejash:${tg?.initDataUnsafe.user?.id ?? 'demo'}`;
type Cache = { state: State; rev: number; dirty: boolean };
const readCache = (): Cache | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; } };
const writeCache = (c: Cache) => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* joy yo‘q */ } };

export const api = (path: string, method = 'GET', body?: unknown) => fetch(`/api/${path}`, {
  method, headers: { authorization: `tma ${initData}`, 'content-type': 'application/json' },
  body: body ? JSON.stringify(body) : undefined,
});

export function useStore() {
  const [state, setState] = useState<State | null>(null);
  const [status, setStatus] = useState<Status>(serverMode ? 'saved' : 'demo');
  const ref = useRef<Cache>({ state: emptyState(), rev: 0, dirty: false });
  const queue = useRef<((s: State) => State)[]>([]);   // serverga hali yetmagan amallar
  const busy = useRef(false);
  const carried = useRef(false);   // oldingi seansdan qolgan, navbatda yo‘q o‘zgarishlar

  const commit = (next: Cache) => { ref.current = next; writeCache(next); setState(next.state); };

  const flush = useCallback(async () => {
    if (!serverMode || busy.current || !ref.current.dirty) return;
    busy.current = true;
    setStatus('saving');
    try {
      while (ref.current.dirty) {
        const sent = ref.current.state, count = queue.current.length;
        const res = await api('state', 'PUT', { state: sent, rev: ref.current.rev });
        if (res.status === 409) {              // boshqa qurilma yozgan: uning ustiga amallarimizni qayta qo‘llaymiz
          const remote = await res.json();
          const keepLocal = carried.current && await confirmAction(CONFLICT);
          const merged = keepLocal ? ref.current.state : queue.current.reduce((s, f) => f(s), (remote.state ?? emptyState()) as State);
          carried.current = keepLocal;
          commit({ state: merged, rev: remote.rev, dirty: true });
          continue;
        }
        if (res.status === 401) { setStatus('auth'); return; }
        if (res.status === 403) { setStatus('locked'); return; }
        if (!res.ok) throw new Error(String(res.status));
        const { rev } = await res.json();
        queue.current.splice(0, count);
        carried.current = false;
        commit({ state: ref.current.state, rev, dirty: ref.current.state !== sent });
      }
      setStatus('saved');
    } catch { setStatus('offline'); }
    finally { busy.current = false; }
  }, []);

  useEffect(() => {
    const cache = readCache();
    (async () => {
      if (!serverMode) return commit(cache ?? { state: emptyState(), rev: 0, dirty: false });
      try {
        const res = await api('state');
        if (res.status === 401) { setStatus('auth'); return; }
        if (res.status === 403) { setStatus('locked'); return; }
        if (!res.ok) throw new Error();
        const remote = await res.json();
        // oflayn qilingan o‘zgarishlar jimgina yo‘qolmasligi kerak
        if (cache?.dirty && (cache.rev === remote.rev || await confirmAction(CONFLICT))) {
          carried.current = true;
          commit({ ...cache, rev: remote.rev });
          void flush();
        }
        else commit({ state: remote.state ?? emptyState(), rev: remote.rev, dirty: false });
      } catch {
        carried.current = cache?.dirty ?? false;
        commit(cache ?? { state: emptyState(), rev: 0, dirty: false });
        setStatus('offline');
      }
    })();
    const retry = setInterval(() => void flush(), 15_000);
    return () => clearInterval(retry);
  }, [flush]);

  const mutate: Mutate = useCallback(change => {
    const next = change(ref.current.state);
    if (next === ref.current.state) return;
    if (serverMode) queue.current.push(change);
    commit({ ...ref.current, state: next, dirty: serverMode });
    void flush();
  }, [flush]);

  return { state, status, mutate };
}
