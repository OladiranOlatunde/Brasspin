import { DELIVERABLES_COPY as copy } from "@/components/copy/deliverables";
import { fillCopy } from "@/components/copy/fill-copy";
import type { Deliverable, DeliverableState, PostPlatform } from "./deliverable-types";

export function stateLabel(state: DeliverableState): string {
  return copy[`dv.state.${state}`];
}

export function platformLabel(platform: PostPlatform): string {
  return copy[`dv.platform.${platform}`];
}

// "YouTube, TikTok or X" for the platform helper.
export function listPlatforms(platforms: readonly PostPlatform[]): string {
  const names = platforms.map(platformLabel);
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`;
}

// 12430 becomes "12,430". Views are whole numbers.
export function formatCount(value: number): string {
  return String(Math.trunc(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function itemLabel(deliverable: Pick<Deliverable, "format" | "n">): string {
  return fillCopy(copy["dv.item"], { format: deliverable.format, n: deliverable.n });
}
