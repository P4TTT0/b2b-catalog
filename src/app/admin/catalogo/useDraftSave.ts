"use client";

import { useEffect, useRef, useState, useTransition } from "react";

import type { CatalogResult } from "./actions";
import { useSave } from "./useSave";

// A save on its way: what it leaves (`key`), what the server listed when it was sent (`from`), and whether it already
// worked. Until the list catches up, the draft is compared with it and not with the list.
type Sent = { key: string; from: string; landed: boolean };

// What outlives a panel, by product code. `failed`: the changes of a save that failed after the admin moved on, which
// come back when the product opens again; a later save that works clears them. `open`: the panels open right now; one
// that reopened the product before its save failed takes the changes back, if it has none of its own.
export type DraftMemory<Draft> = {
  failed: Map<string, Draft>;
  open: Map<string, (failed: Draft) => boolean>;
};

export const draftMemory = <Draft>(): DraftMemory<Draft> => ({
  failed: new Map(),
  open: new Map(),
});

// Saves a list the admin edits as a draft (the photos or the variants of a product). It runs in the background, like
// every save of the catalog: the list counts as saved at once, and a failure makes it unsaved again. `key` says what
// the draft leaves and `listed` what the server has, in the same terms.
export function useDraftSave<Draft>({
  code,
  memory,
  draft,
  empty,
  setDraft,
  key,
  listed,
}: {
  code: string;
  memory: DraftMemory<Draft>;
  draft: Draft;
  empty: Draft;
  setDraft: (draft: Draft) => void;
  key: string;
  listed: string;
}) {
  const runSave = useSave();
  const [, startTransition] = useTransition();
  const [sent, setSent] = useState<Sent | null>(null);
  if (sent) {
    const caughtUp =
      listed === sent.key
        ? sent.landed || listed !== sent.from
        : sent.landed && listed !== sent.from;
    if (caughtUp) setSent(null);
  } else if (key === listed && draft !== empty) {
    // The server has everything: nothing of the draft is left to say.
    setDraft(empty);
  }
  const dirty = key !== (sent?.key ?? listed);

  const mounted = useRef(true);
  const clean = useRef(true);
  useEffect(() => {
    clean.current = draft === empty && !sent;
  });
  useEffect(() => {
    mounted.current = true;
    memory.failed.delete(code);
    const take = (failed: Draft) => {
      if (!clean.current) return false;
      setDraft(failed);
      return true;
    };
    memory.open.set(code, take);
    return () => {
      mounted.current = false;
      if (memory.open.get(code) === take) memory.open.delete(code);
    };
  }, [code, memory, setDraft]);

  function save(
    task: () => Promise<CatalogResult>,
    describe: (failure: CatalogResult) => CatalogResult,
    onSaved?: () => void,
  ) {
    const sending: Sent = { key, from: listed, landed: false };
    setSent(sending);
    startTransition(async () => {
      const result = await runSave(task, describe);
      // Only the last save sent decides: a newer one carries everything this one did.
      setSent((now) =>
        now !== sending ? now : result.ok ? { ...sending, landed: true } : null,
      );
      if (result.ok) {
        memory.failed.delete(code);
        onSaved?.();
      } else if (!mounted.current && !memory.open.get(code)?.(draft)) {
        memory.failed.set(code, draft);
      }
    });
  }

  return { dirty, save };
}
