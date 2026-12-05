import { DELIVERABLE_LIMITS } from "./deliverable-limits";

export type FileInfo = { name: string; size: number; type: string };
export type FileProblem = { name: string; reason: "type" | "size" | "empty" };

export type FileCheck = {
  problems: FileProblem[];
  tooMany: boolean;
};

// C-19: at most 5 screenshots, 5 MB each, png, jpeg or webp. The server checks again, strips EXIF and stores them privately.
export function checkFiles(files: readonly FileInfo[]): FileCheck {
  const problems: FileProblem[] = [];
  for (const file of files) {
    if (!(DELIVERABLE_LIMITS.FILE_TYPES as readonly string[]).includes(file.type)) {
      problems.push({ name: file.name, reason: "type" });
    } else if (file.size <= 0) {
      problems.push({ name: file.name, reason: "empty" });
    } else if (file.size > DELIVERABLE_LIMITS.MAX_FILE_BYTES) {
      problems.push({ name: file.name, reason: "size" });
    }
  }
  return { problems, tooMany: files.length > DELIVERABLE_LIMITS.MAX_FILES };
}

// Whole numbers only: views are counted, never estimated. Returns null for anything else.
export function parseViews(text: string): number | null {
  const raw = text.trim();
  if (!/^(?:\d{1,3}(?:,\d{3})+|\d+)$/.test(raw)) return null;
  const value = raw.replace(/,/g, "");
  return value.length > DELIVERABLE_LIMITS.MAX_VIEWS_DIGITS ? null : Number(value);
}
