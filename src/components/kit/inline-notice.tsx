import type { ReactNode } from "react";
import { AlertCircleIcon } from "@/components/icons/alert-circle-icon";
import { AlertTriangleIcon } from "@/components/icons/alert-triangle-icon";
import { CheckCircleIcon } from "@/components/icons/check-circle-icon";
import { InfoIcon } from "@/components/icons/info-icon";
import { cn } from "@/components/cn";
import { NOTICE_TONES, type NoticeIconName, type NoticeTone } from "./inline-notice-tones";

type InlineNoticeProps = {
  tone: NoticeTone;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
};

function NoticeIcon({ name }: { name: NoticeIconName }) {
  switch (name) {
    case "info":
      return <InfoIcon size={20} />;
    case "alert-circle":
      return <AlertCircleIcon size={20} />;
    case "alert-triangle":
      return <AlertTriangleIcon size={20} />;
    case "check-circle":
      return <CheckCircleIcon size={20} />;
  }
}

export function InlineNotice({ tone, children, action, className }: InlineNoticeProps) {
  const spec = NOTICE_TONES[tone];
  return (
    <div
      role={spec.role}
      className={cn("flex items-start gap-3 rounded-lg border p-3 text-body", spec.className, className)}
    >
      <span className="mt-1 shrink-0">
        <NoticeIcon name={spec.icon} />
      </span>
      <div className="min-w-0 flex-1">{children}</div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
