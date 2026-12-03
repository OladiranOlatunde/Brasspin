import type { Metadata } from "next";
import { OFFER_BUILDER_COPY as copy } from "@/components/copy/offer-builder";
import { OfferBuilderFlow } from "@/components/flows/offer-builder/offer-builder-flow";

export const metadata: Metadata = { title: copy["ob.title"] };

export default function NewOfferPage() {
  return <OfferBuilderFlow />;
}
