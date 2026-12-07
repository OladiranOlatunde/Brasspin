import type { OfferView } from "@/components/offers/offer-types";

export type KitBlock = { id: string; title: string; text: string };

function titleCase(value: string): string {
  return value.replaceAll("_", " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

export function creatorKitBlocks(offer: OfferView): KitBlock[] {
  const deliverable = offer.deliverables[0];
  const format = deliverable?.format ?? "your agreed format";
  const objective = offer.objective ? titleCase(offer.objective) : "Not set";
  const brief = [
    `Audience: ${offer.audienceProblem}`,
    `Problem: ${offer.pitch}`,
    `Objective: ${objective}`,
    `Must show: ${offer.mustShow}`,
    `No-go: ${offer.mustAvoid}`,
  ].join("\n");
  const beatSheet = [
    `Format: ${format}`,
    `1. Open with the audience problem: ${offer.audienceProblem}`,
    `2. Introduce ${offer.startupName} and its product: ${offer.pitch}`,
    `3. Show: ${offer.mustShow}`,
    `4. Keep in mind: ${offer.mustAvoid}`,
    "5. Close with your own view and the agreed call to action, if one is provided.",
  ].join("\n");
  const xOutline = [
    "1. State the problem in your own words.",
    `2. Introduce ${offer.startupName} and the product context: ${offer.pitch}`,
    `3. Show the agreed example: ${offer.mustShow}`,
    "4. Share your own observation; avoid claims that are not in the offer brief.",
    "5. Close with the tracked link and any agreed call to action.",
  ].join("\n");
  const youtubePoints = [
    `1. Who this is for: ${offer.audienceProblem}`,
    `2. The problem the product addresses: ${offer.pitch}`,
    `3. What the offer asks you to show: ${offer.mustShow}`,
    "4. Demonstrate the product in your own format and voice.",
    `5. Stay within the agreed no-go: ${offer.mustAvoid}`,
    "6. Use the disclosure and tracked link supplied with the deal.",
  ].join("\n");

  return [
    { id: "brief", title: "Brief in 5 lines", text: brief },
    { id: "angle", title: "Angle cards", text: "No founder-selected angle is included in this sample offer." },
    { id: "proof", title: "Proof links", text: "No Proof Vault links are selected for this sample offer." },
    { id: "beat", title: "Beat sheet", text: beatSheet },
    { id: "x-outline", title: "X thread outline", text: xOutline },
    { id: "youtube", title: "YouTube talking points", text: youtubePoints },
    { id: "disclosure", title: "Disclosure copy", text: `Paid partnership with ${offer.startupName}. #ad` },
    { id: "link-code", title: "Link and promo code", text: "Sample link placeholder: /try/sample-code\nNo promo code is listed in these sample terms." },
    { id: "cta", title: "Suggested call to action", text: "No suggested call to action was provided in these sample terms." },
  ];
}
