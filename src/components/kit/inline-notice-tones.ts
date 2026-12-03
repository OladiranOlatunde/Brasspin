export type NoticeTone = "info" | "warn" | "error" | "success";

export type NoticeIconName = "info" | "alert-circle" | "alert-triangle" | "check-circle";

export type NoticeToneSpec = {
  icon: NoticeIconName;
  className: string;
  role: "status" | "alert";
};

// Info uses ink and an icon, never blue (FES-001 section 6.1). Status colours pair a tint only with its own ink (DR-25).
export const NOTICE_TONES: Record<NoticeTone, NoticeToneSpec> = {
  info: {
    icon: "info",
    className: "border-line bg-sunken text-ink",
    role: "status",
  },
  warn: {
    icon: "alert-circle",
    className: "border-provisional bg-provisional-tint text-provisional-ink",
    role: "status",
  },
  error: {
    icon: "alert-triangle",
    className: "border-disputed bg-disputed-tint text-disputed-ink",
    role: "alert",
  },
  success: {
    icon: "check-circle",
    className: "border-verified bg-verified-tint text-verified-ink",
    role: "status",
  },
};
