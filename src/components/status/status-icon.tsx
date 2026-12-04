import { AlertTriangleIcon } from "@/components/icons/alert-triangle-icon";
import { CheckCircleIcon } from "@/components/icons/check-circle-icon";
import { ClockIcon } from "@/components/icons/clock-icon";
import type { IconProps } from "@/components/icons/icon";
import type { StatusIconName } from "./status-tones";

type StatusIconProps = IconProps & { name: StatusIconName };

export function StatusIcon({ name, ...props }: StatusIconProps) {
  switch (name) {
    case "check-circle":
      return <CheckCircleIcon {...props} />;
    case "clock":
      return <ClockIcon {...props} />;
    case "alert-triangle":
      return <AlertTriangleIcon {...props} />;
  }
}
