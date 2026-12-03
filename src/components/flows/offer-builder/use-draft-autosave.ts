"use client";

import { useEffect, useRef, useState } from "react";
import { draftKey, serializeDraft } from "./draft-storage";
import { MOCK_DRAFT_ID, MOCK_USER_ID, mockSaveDraft } from "./mock-offer-api";
import type { OfferDraft } from "./offer-draft";
import { OFFER_LIMITS } from "./offer-limits";
import type { SaveState } from "./save-status";

// Local copy 500 ms after the last change, server copy after 5 s idle (FES-001 sections 10.3 and 15.2).
// "Saved" says nothing about validity. Local storage holds form values only.
export function useDraftAutosave(draft: OfferDraft, active: boolean): SaveState {
  const [state, setState] = useState<SaveState>("idle");
  const initial = useRef(draft);

  useEffect(() => {
    if (!active || draft === initial.current) return;
    let cancelled = false;
    const key = draftKey(MOCK_USER_ID, MOCK_DRAFT_ID);

    const local = setTimeout(() => {
      try {
        window.localStorage.setItem(key, serializeDraft(draft));
      } catch {
        // Storage can be full or blocked. The draft still lives on screen and on the server copy.
      }
    }, OFFER_LIMITS.DRAFT_LOCAL_DEBOUNCE_MS);

    const server = setTimeout(async () => {
      setState("saving");
      const result = await mockSaveDraft();
      if (!cancelled) setState(result.ok ? "saved" : "error");
    }, OFFER_LIMITS.DRAFT_AUTOSAVE_IDLE_MS);

    return () => {
      cancelled = true;
      clearTimeout(local);
      clearTimeout(server);
    };
  }, [draft, active]);

  return state;
}
