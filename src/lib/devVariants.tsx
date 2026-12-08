import { useSyncExternalStore } from 'react';

/**
 * TEMPORARY (PW-152 design checkpoint): switches between the two candidate
 * mobile-nav and wide-table designs. Read from `?nav=` / `?table=` on load,
 * then from localStorage. Delete this file once the maintainer picks.
 */
export type NavVariant = 'drawer' | 'tabs';
export type TableVariant = 'scroll' | 'cards';
type Variants = { nav: NavVariant; table: TableVariant };

const KEY = 'pw152.variants';
const listeners = new Set<() => void>();

function load(): Variants {
  const fallback: Variants = { nav: 'drawer', table: 'scroll' };
  let stored: Partial<Variants> = {};
  try {
    stored = JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    stored = {};
  }
  const params = new URLSearchParams(window.location.search);
  const nav = params.get('nav') ?? stored.nav;
  const table = params.get('table') ?? stored.table;
  return {
    nav: nav === 'tabs' ? 'tabs' : fallback.nav,
    table: table === 'cards' ? 'cards' : fallback.table,
  };
}

let current = load();

function set(next: Partial<Variants>) {
  current = { ...current, ...next };
  localStorage.setItem(KEY, JSON.stringify(current));
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

// eslint-disable-next-line react-refresh/only-export-components -- temporary checkpoint toggle
export function useDevVariants() {
  return useSyncExternalStore(subscribe, () => current);
}

/** Floating switcher, rendered only in dev builds. */
export function DevVariantToggle() {
  const v = useDevVariants();
  if (!import.meta.env.DEV) return null;
  return (
    <div className="fixed right-2 bottom-20 z-[60] flex flex-col gap-1 rounded-md border bg-background/95 p-1.5 text-[11px] shadow-md md:bottom-2">
      <button
        type="button"
        className="rounded bg-muted px-2 py-1 font-mono"
        onClick={() => set({ nav: v.nav === 'drawer' ? 'tabs' : 'drawer' })}
      >
        nav: {v.nav}
      </button>
      <button
        type="button"
        className="rounded bg-muted px-2 py-1 font-mono"
        onClick={() => set({ table: v.table === 'scroll' ? 'cards' : 'scroll' })}
      >
        table: {v.table}
      </button>
    </div>
  );
}
