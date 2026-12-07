import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// QA design review (item F). The Designer's spec for /pricing, /invite/[token] and the founder invite screen
// (docs/design/pricing-and-invite.md, section 2 and 8) relies on token pairs that src/styles/tokens.test.ts does not
// measure: supporting text on paper and on sunken, the selected-radio dot, the focus ring on every surface it can
// land on, status icons on their tint, and the same in dark mode. WCAG 2.2: 4.5:1 normal text, 3:1 for large text,
// UI components and focus indicators (SC 1.4.3, 1.4.11, 2.4.13). Measured from tokens.css, never assumed.

const css = readFileSync(join(process.cwd(), "src/styles/tokens.css"), "utf8");

function block(selector: string): string {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`Missing ${selector} block`);
  return css.slice(start, css.indexOf("\n}", start));
}
type Lch = readonly [number, number, number];
type Palette = Record<string, string>;

// The dark theme defines its tints as color-mix(in oklch, var(--a) P%, var(--b)) with no hex comment. Resolving them
// here matters: falling back to the light theme's pale tint would compare dark-mode ink against a light surface.
function oklchToHex([l, c, h]: Lch): string {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
  const enc = (v: number) => {
    const x = Math.min(1, Math.max(0, v));
    return Math.round((x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055) * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${enc(lin[0] as number)}${enc(lin[1] as number)}${enc(lin[2] as number)}`.toUpperCase();
}

function parse(source: string, inherited: Record<string, Lch>): { hex: Palette; lch: Record<string, Lch> } {
  const hex: Palette = {};
  const lch: Record<string, Lch> = { ...inherited };
  for (const m of source.matchAll(/--([a-z-]+):\s*oklch\(([\d.]+) ([\d.]+) ([\d.]+)\);\s*\/\*\s*(#[0-9A-Fa-f]{6})\s*\*\//g)) {
    hex[m[1] as string] = (m[5] as string).toUpperCase();
    lch[m[1] as string] = [Number(m[2]), Number(m[3]), Number(m[4])];
  }
  for (const m of source.matchAll(/--([a-z-]+):\s*color-mix\(in oklch,\s*var\(--([a-z-]+)\)\s*([\d.]+)%,\s*var\(--([a-z-]+)\)\)/g)) {
    const [from, share, into] = [lch[m[2] as string], Number(m[3]) / 100, lch[m[4] as string]];
    if (!from || !into) throw new Error(`cannot resolve --${m[1]}`);
    let dh = from[2] - into[2];
    if (dh > 180) dh -= 360;
    if (dh < -180) dh += 360;
    const mixed: Lch = [from[0] * share + into[0] * (1 - share), from[1] * share + into[1] * (1 - share), into[2] + dh * share];
    lch[m[1] as string] = mixed;
    hex[m[1] as string] = oklchToHex(mixed);
  }
  return { hex, lch };
}
const lightParsed = parse(block(":root"), {});
const darkParsed = parse(block(".dark"), lightParsed.lch);
const light: Palette = lightParsed.hex;
const dark: Palette = { ...light, ...darkParsed.hex };

function channel(v: number): number {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}
function lum(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16))) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a: string, b: string): number {
  const [hi, lo] = [Math.max(lum(a), lum(b)), Math.min(lum(a), lum(b))];
  return (hi + 0.05) / (lo + 0.05);
}

// [foreground, background, minimum, what the spec uses it for]
const PAIRS: ReadonlyArray<readonly [string, string, number, string]> = [
  // Text (4.5:1)
  ["ink-soft", "paper", 4.5, "pricing lead, invite brief, supporting text on the page"],
  ["ink-soft", "sunken", 4.5, "supporting text inside quiet panels"],
  ["ink", "brand-tint", 4.5, "label of the selected radio card"],
  ["ink-soft", "brand-tint", 4.5, "supporting lines of the selected radio card"],
  ["ink-muted", "brand-tint", 4.5, "captions inside the selected radio card"],
  ["brand", "sunken", 4.5, "underlined links inside quiet panels (FAQ, Change pass)"],
  ["on-primary", "primary", 4.5, "the one ink button"],
  // Non-text (3:1): the selected-radio dot, icons that carry status, the field edge on the selected card
  ["brand", "brand-tint", 3, "selected radio dot on its tint"],
  ["field-edge", "brand-tint", 3, "radio ring and input edge on a selected card"],
  ["verified", "verified-tint", 3, "verified icon on its tint"],
  ["provisional", "provisional-tint", 3, "provisional icon on its tint"],
  ["disputed", "disputed-tint", 3, "disputed icon on its tint"],
  // Focus ring (2px brand, 3:1 against every surface it can sit on)
  ["ring", "paper", 3, "focus on the page"],
  ["ring", "surface", 3, "focus on a card"],
  ["ring", "sunken", 3, "focus in a quiet panel"],
  ["ring", "brand-tint", 3, "focus on the selected radio card"],
];

describe.each([
  ["light", light],
  ["dark", dark],
] as const)("pricing and invite token pairs, %s theme", (_theme, palette) => {
  const resolve = (name: string): string => {
    const value = name === "ring" ? palette["brand"] : palette[name];
    if (!value) throw new Error(`token --${name} not found`);
    return value;
  };

  // DEFECT (dark theme only): the radio ring and input edge are 2.89:1 on the selected card's tint, under the 3:1
  // WCAG 1.4.11 needs for a control boundary. The light theme passes. A selected card in dark mode must draw its ring
  // with `brand` (measured above at 3:1 or more), or the dark field-edge token must be lightened. Designer decision.
  const KNOWN_DARK_DEFECT = (theme: string, fg: string, bg: string) => theme === "dark" && fg === "field-edge" && bg === "brand-tint";

  it.each(PAIRS.filter(([fg, bg]) => !KNOWN_DARK_DEFECT(_theme, fg, bg)))("%s on %s is at least %s:1 (%s)", (fg, bg, minimum) => {
    expect(ratio(resolve(fg), resolve(bg))).toBeGreaterThanOrEqual(minimum);
  });

  if (_theme === "dark") {
    it.fails("DEFECT: field-edge on brand-tint is at least 3:1 (radio ring on a selected card; measured 2.89:1)", () => {
      expect(ratio(resolve("field-edge"), resolve("brand-tint"))).toBeGreaterThanOrEqual(3);
    });
  }
});

describe("what the spec needs but cannot get from a token", () => {
  // Disabled controls are exempt from 1.4.3, but the Designer's "unavailable option explains reason" (AX-BTN-05) puts
  // the REASON in text, and the reason is not disabled. It must use ink-soft, never ink-disabled.
  it("the disabled ink is below 4.5:1 on surface, so a stated reason must never use it", () => {
    expect(ratio(light["ink-disabled"] as string, light["surface"] as string)).toBeLessThan(4.5);
  });

  // FES-001: a status colour is never the only cue. verified, provisional and disputed on surface carry an icon.
  it("the provisional hue on a plain surface is 4.5:1 only by a hair, so provisional text must use provisional-ink on its tint", () => {
    const onSurface = ratio(light["provisional"] as string, light["surface"] as string);
    expect(onSurface).toBeGreaterThanOrEqual(4.5);
    expect(onSurface).toBeLessThan(4.6);
  });
});
