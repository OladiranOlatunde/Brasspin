"use client";

import { useEffect, useState } from "react";
import { CheckCircleIcon } from "@/components/icons/check-circle-icon";
import { Button } from "@/components/ui/button";
import type { ButtonVariant } from "@/components/ui/button-styles";

const CONFIRM_MS = 1500;

type CopyButtonProps = {
  text: string;
  label: string;
  copiedLabel: string;
  variant?: ButtonVariant;
};

// Copies text and confirms inline for 1.5 s (FES-001 section 9.3). If the browser refuses, nothing is claimed.
export function CopyButton({ text, label, copiedLabel, variant = "primary" }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), CONFIRM_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <Button
      variant={variant}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? <CheckCircleIcon size={16} /> : null}
      <span aria-live="polite">{copied ? copiedLabel : label}</span>
    </Button>
  );
}
