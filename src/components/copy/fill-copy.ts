// ICU-style placeholder interpolation for copy (FES-001 section 8.4): "{n} of 8 ready".
export function fillCopy(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) => {
    const value = values[key];
    return value === undefined ? match : String(value);
  });
}
