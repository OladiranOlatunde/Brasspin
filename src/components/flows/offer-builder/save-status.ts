import type { OfferBuilderCopyKey } from "@/components/copy/offer-builder";

// FES-001 section 15.6. "Saved" says nothing about whether the draft is valid.
export type SaveState = "idle" | "saving" | "saved" | "error";

export function saveStatusKey(state: SaveState): OfferBuilderCopyKey | null {
  switch (state) {
    case "idle":
      return null;
    case "saving":
      return "ob.save.saving";
    case "saved":
      return "ob.save.saved";
    case "error":
      return "ob.save.error";
  }
}
