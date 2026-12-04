// FES-001 DR-45: a character counter appears only in the last 20% of the limit.
const COUNTER_START_RATIO = 0.8;

export function shouldShowCounter(current: number, max: number): boolean {
  if (max <= 0) return false;
  return current >= Math.ceil(max * COUNTER_START_RATIO);
}

export function fieldIds(id: string): { helper: string; error: string } {
  return { helper: `${id}-helper`, error: `${id}-error` };
}

// DR-41: the error replaces the helper, so only one of them is ever described.
export function describedBy(id: string, hasHelper: boolean, hasError: boolean): string | undefined {
  const ids = fieldIds(id);
  if (hasError) return ids.error;
  if (hasHelper) return ids.helper;
  return undefined;
}
