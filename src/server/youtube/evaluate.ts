// What a YouTube Data API `videos.list` answer (parts `status` and `snippet`) says about a post.
// Pure. "Live" here means: the video exists, finished processing, and is public.

export type VideoInfo = {
  privacyStatus: string;
  uploadStatus: string;
  description: string;
};

export type LiveVerdict = {
  live: boolean;
  // null when the offer does not require a disclosure, so nothing was looked for.
  disclosureFound: boolean | null;
  // A short code for the audit row, never free text from the video.
  reason: "public_and_processed" | "not_public" | "not_processed" | "not_found";
};

// Words that disclose a paid post in a description. A default (the PRD asks the creator to attest
// the disclosure, and names no list); a missing marker does not fail the post, it is shown to the
// founder as "not found in the description".
export const DISCLOSURE_MARKERS: readonly string[] = ["#ad", "#sponsored", "#paidpartnership", "paid partnership", "paid promotion", "sponsored"];

function hasMarker(description: string): boolean {
  const text = description.toLowerCase();
  return DISCLOSURE_MARKERS.some((marker) => {
    if (!marker.startsWith("#")) return text.includes(marker);
    // "#ad" must not match "#adventure": a hashtag marker ends at a non-word character.
    let from = 0;
    while ((from = text.indexOf(marker, from)) !== -1) {
      const next = text[from + marker.length];
      if (next === undefined || !/[a-z0-9_]/.test(next)) return true;
      from += marker.length;
    }
    return false;
  });
}

export function evaluateLive(info: VideoInfo | null, options: { disclosureRequired: boolean }): LiveVerdict {
  if (info === null) return { live: false, disclosureFound: options.disclosureRequired ? false : null, reason: "not_found" };
  const disclosureFound = options.disclosureRequired ? hasMarker(info.description) : null;
  if (info.uploadStatus !== "processed") return { live: false, disclosureFound, reason: "not_processed" };
  if (info.privacyStatus !== "public") return { live: false, disclosureFound, reason: "not_public" };
  return { live: true, disclosureFound, reason: "public_and_processed" };
}
