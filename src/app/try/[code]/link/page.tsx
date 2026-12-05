import type { Metadata } from "next";
import { cache } from "react";
import { redirect } from "next/navigation";
import { loadWrapper } from "@/components/wrapper/load-wrapper";
import { wrapperViewData } from "@/components/wrapper/wrapper-load-view";
import { wrapperMetadata } from "@/components/wrapper/wrapper-metadata";
import { WrapperView } from "@/components/wrapper/wrapper-view";

type LinkPageProps = { params: Promise<{ code: string }> };

const loadForRequest = cache((code: string) => loadWrapper(code));

export async function generateMetadata({ params }: LinkPageProps): Promise<Metadata> {
  const { code } = await params;
  const result = await loadForRequest(code);
  const data = wrapperViewData(result, code);
  return {
    ...wrapperMetadata(data),
    ...(process.env.APP_ORIGIN ? { metadataBase: new URL(process.env.APP_ORIGIN) } : {}),
    alternates: { canonical: `/try/${encodeURIComponent(code)}` },
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}

export default async function WrapperLinkPage({ params }: LinkPageProps) {
  const { code } = await params;
  const result = await loadForRequest(code);
  if (result.kind === "direct") {
    const routePath = `/try/${encodeURIComponent(code)}`;
    redirect(result.redirectTo === routePath ? result.redirectTo : routePath);
  }
  return <WrapperView data={wrapperViewData(result, code)} />;
}
