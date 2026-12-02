export type StatusTone = "verified" | "provisional" | "disputed";

export type StatusIconName = "check-circle" | "clock" | "alert-triangle";

export type StatusToneSpec = {
  label: string;
  icon: StatusIconName;
  chipClass: string;
  textClass: string;
};

// FES-001 DR-24: a status colour always travels with a distinct icon shape and a text label.
export const STATUS_TONES: Record<StatusTone, StatusToneSpec> = {
  verified: {
    label: "Verified",
    icon: "check-circle",
    chipClass: "bg-verified-tint text-verified-ink",
    textClass: "text-verified",
  },
  provisional: {
    label: "Provisional",
    icon: "clock",
    chipClass: "bg-provisional-tint text-provisional-ink",
    textClass: "text-provisional",
  },
  disputed: {
    label: "Disputed",
    icon: "alert-triangle",
    chipClass: "bg-disputed-tint text-disputed-ink",
    textClass: "text-disputed",
  },
};
