import { STATUS_TONES, type StatusTone } from "@/components/status/status-tones";

const MAX_WORDS = 3;

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed === "" ? 0 : trimmed.split(/\s+/).length;
}

// FES-001 section 9.3: status chips carry at most three words and are never empty.
export function resolveStatusLabel(tone: StatusTone, label?: string): string {
  if (label === undefined) return STATUS_TONES[tone].label;
  const words = countWords(label);
  if (words === 0 || words > MAX_WORDS) return STATUS_TONES[tone].label;
  return label.trim();
}
