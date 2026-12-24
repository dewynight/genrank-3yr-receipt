'use client';

import { useCallback, useEffect, useState } from 'react';

import {
  mergeShelfItems,
  readShelf,
  removeShelfItem,
  SHELF_EVENT,
  shelfItemId,
  updateShelfItem,
  upsertShelfItem,
  writeShelf,
  type ShelfInput,
  type ShelfItem,
} from '@/lib/shelf';

export interface UseShelfResult {
  /** null until localStorage has been read on the client (avoids SSR hydration mismatch). */
  items: ShelfItem[] | null;
  ready: boolean;
  storageError: boolean;
  save: (input: ShelfInput) => boolean;
  update: (id: string, patch: Partial<Pick<ShelfItem, 'usage' | 'purchaseDate'>>) => boolean;
  remove: (id: string) => boolean;
  merge: (incoming: ShelfItem[]) => { added: number; ok: boolean };
}

/**
 * Shared shelf state. Every component that calls useShelf() stays in sync through the custom
 * SHELF_EVENT (same tab) and the `storage` event (other tabs). localStorage only — no server.
 */
export function useShelf(): UseShelfResult {
  const [items, setItems] = useState<ShelfItem[] | null>(null);
  const [storageError, setStorageError] = useState(false);

  useEffect(() => {
    setItems(readShelf());
    const sync = () => setItems(readShelf());
    window.addEventListener(SHELF_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(SHELF_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const commit = useCallback((next: ShelfItem[]) => {
    const ok = writeShelf(next);
    setStorageError(!ok);
    setItems(ok ? next : readShelf());
    return ok;
  }, []);

  const save = useCallback(
    (input: ShelfInput) => {
      const current = readShelf();
      const next = upsertShelfItem(current, input);
      if (next === current) return false;
      return commit(next);
    },
    [commit],
  );

  const update = useCallback(
    (id: string, patch: Partial<Pick<ShelfItem, 'usage' | 'purchaseDate'>>) => {
      const current = readShelf();
      return commit(updateShelfItem(current, id, patch));
    },
    [commit],
  );

  const remove = useCallback(
    (id: string) => {
      const current = readShelf();
      return commit(removeShelfItem(current, id));
    },
    [commit],
  );

  const merge = useCallback(
    (incoming: ShelfItem[]) => {
      const current = readShelf();
      const merged = mergeShelfItems(current, incoming);
      const ok = commit(merged.items);
      return { added: merged.added, ok };
    },
    [commit],
  );

  return { items, ready: items !== null, storageError, save, update, remove, merge };
}

export { shelfItemId };
