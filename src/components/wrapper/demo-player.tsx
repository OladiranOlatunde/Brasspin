"use client";

import { useState } from "react";
import { WRAPPER_COPY as copy } from "@/components/copy/wrapper";
import { fillCopy } from "@/components/copy/fill-copy";
import { InfoIcon } from "@/components/icons/info-icon";
import { isAllowedEmbed, isFirstPartyAsset } from "./wrapper-links";

type DemoPlayerProps = {
  embedUrl: string;
  posterSrc: string | null;
  title: string;
};

type PlayState = "idle" | "playing" | "failed";

// A poster and a play button. Nothing from another host loads until the visitor presses play (PRD 7.4.2): the
// poster must be ours, and the embed is checked against the allowlist at the moment of the press.
export function DemoPlayer({ embedUrl, posterSrc, title }: DemoPlayerProps) {
  const [state, setState] = useState<PlayState>("idle");

  return (
    <div className="flex flex-col gap-2">
      <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-line bg-sunken">
        {state === "playing" ? (
          <iframe
            src={embedUrl}
            title={title}
            className="absolute inset-0 size-full"
            allow="fullscreen"
            allowFullScreen
            referrerPolicy="no-referrer"
            sandbox="allow-scripts allow-same-origin allow-presentation"
            onError={() => setState("failed")}
          />
        ) : (
          <>
            {isFirstPartyAsset(posterSrc) ? (
              // eslint-disable-next-line @next/next/no-img-element -- a fixed-size first-party poster; next/image is not needed
              <img src={posterSrc} alt="" className="absolute inset-0 size-full object-cover" />
            ) : null}
            <button
              type="button"
              onClick={() => setState(isAllowedEmbed(embedUrl) ? "playing" : "failed")}
              className="press absolute inset-0 flex items-center justify-center text-label text-ink"
            >
              <span className="flex min-h-11 items-center rounded-full bg-surface px-6 shadow-key">{copy["wr.demo.play"]}</span>
            </button>
          </>
        )}
      </div>
      {state === "failed" ? (
        <p role="status" className="flex items-start gap-1 text-caption text-ink-soft">
          <span className="mt-px shrink-0">
            <InfoIcon size={16} />
          </span>
          {copy["wr.demo.failed"]}
        </p>
      ) : null}
    </div>
  );
}

export function demoTitle(creator: string, startup: string): string {
  return fillCopy(copy["wr.demo.title"], { creator, startup });
}
