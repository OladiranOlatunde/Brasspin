import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const css = readFileSync(fileURLToPath(new URL("./tokens.css", import.meta.url)), "utf8");

type Rgb = readonly [number, number, number];
type Token = { oklch: readonly [number, number, number]; hex: string };

function block(selector: string): string {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`Missing ${selector} block`);
  return css.slice(start, css.indexOf("\n}", start));
}

function paletteOf(source: string): Record<string, Token> {
  const out: Record<string, Token> = {};
  const pattern =
    /--([a-z-]+):\s*oklch\(([\d.]+) ([\d.]+) ([\d.]+)\);\s*\/\*\s*(#[0-9A-Fa-f]{6})\s*\*\//g;
  for (const m of source.matchAll(pattern)) {
    out[m[1] as string] = {
      oklch: [Number(m[2]), Number(m[3]), Number(m[4])],
      hex: (m[5] as string).toUpperCase(),
    };
  }
  return out;
}

function oklchToRgb([l, c, h]: readonly [number, number, number]): Rgb {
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
  const encode = (v: number) => {
    const x = Math.min(1, Math.max(0, v));
    return Math.round((x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055) * 255);
  };
  return [encode(lin[0] as number), encode(lin[1] as number), encode(lin[2] as number)];
}

function hexToRgb(hex: string): Rgb {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as unknown as Rgb;
}

function luminance([r, g, b]: Rgb): number {
  const ch = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

function contrast(fg: string, bg: string): number {
  const a = luminance(hexToRgb(fg));
  const b = luminance(hexToRgb(bg));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const light = paletteOf(block(":root"));
const dark = paletteOf(block(".dark"));

function hexOf(palette: Record<string, Token>, name: string): string {
  const token = palette[name];
  if (!token) throw new Error(`Token --${name} not found`);
  return token.hex;
}

describe("tokens.css palette", () => {
  it("defines every light token from FES-001 section 6.2", () => {
    expect(Object.keys(light).sort()).toEqual(
      [
        "paper", "surface", "sunken", "line", "line-strong", "field-edge",
        "ink", "ink-soft", "ink-muted", "ink-disabled",
        "primary", "primary-hover", "on-primary",
        "brand", "brand-hover", "brand-tint", "brand-ink", "on-brand",
        "verified", "verified-tint", "verified-ink",
        "provisional", "provisional-tint", "provisional-ink",
        "disputed", "disputed-tint", "disputed-ink",
      ].sort(),
    );
  });

  it("keeps the ink primary button the same value as ink", () => {
    expect(light["primary"]?.oklch).toEqual(light["ink"]?.oklch);
  });

  it.each(Object.entries(light))("--%s: the OKLCH value matches its hex fallback", (_name, token) => {
    const rgb = oklchToRgb(token.oklch);
    const expected = hexToRgb(token.hex);
    rgb.forEach((v, i) => expect(Math.abs(v - (expected[i] as number))).toBeLessThanOrEqual(2));
  });

  it.each(Object.entries(dark))("dark --%s: the OKLCH value matches its hex fallback", (_name, token) => {
    const rgb = oklchToRgb(token.oklch);
    const expected = hexToRgb(token.hex);
    rgb.forEach((v, i) => expect(Math.abs(v - (expected[i] as number))).toBeLessThanOrEqual(2));
  });

  it("overrides in .dark only tokens that exist in light", () => {
    for (const name of Object.keys(dark)) expect(light).toHaveProperty(name);
  });

  it("holds no hex colour outside comments", () => {
    const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(withoutComments).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe("tokens.css contrast (FES-001 section 6.3)", () => {
  const pairs: ReadonlyArray<readonly [string, string, number, number]> = [
    ["ink", "paper", 16.99, 7],
    ["ink", "surface", 17.74, 7],
    ["ink", "sunken", 16.15, 7],
    ["ink-soft", "surface", 10.02, 4.5],
    ["ink-muted", "surface", 5.99, 4.5],
    ["ink-muted", "paper", 5.74, 4.5],
    ["ink-muted", "sunken", 5.46, 4.5],
    ["on-primary", "primary", 16.99, 7],
    ["on-primary", "primary-hover", 13.14, 7],
    ["on-brand", "brand", 9.19, 4.5],
    ["on-brand", "brand-hover", 11.27, 4.5],
    ["brand", "surface", 9.51, 4.5],
    ["brand", "paper", 9.11, 4.5],
    ["brand-ink", "brand-tint", 10.36, 4.5],
    ["verified", "surface", 6.61, 4.5],
    ["verified-ink", "verified-tint", 9.14, 4.5],
    ["provisional", "surface", 4.51, 4.5],
    ["provisional-ink", "provisional-tint", 7.78, 4.5],
    ["disputed", "surface", 6.11, 4.5],
    ["disputed-ink", "disputed-tint", 8.01, 4.5],
    ["field-edge", "surface", 3.64, 3],
    ["field-edge", "paper", 3.48, 3],
    ["field-edge", "sunken", 3.31, 3],
  ];

  it.each(pairs)("%s on %s meets its requirement and the measured ratio", (fg, bg, measured, minimum) => {
    const ratio = contrast(hexOf(light, fg), hexOf(light, bg));
    expect(ratio).toBeGreaterThanOrEqual(minimum);
    expect(Math.abs(ratio - measured)).toBeLessThan(0.05);
  });

  it("keeps line-strong decorative (below the 3:1 control-boundary need)", () => {
    expect(contrast(hexOf(light, "line-strong"), hexOf(light, "surface"))).toBeLessThan(3);
  });

  const darkPairs: ReadonlyArray<readonly [string, string, number]> = [
    ["ink", "paper", 7],
    ["ink", "surface", 7],
    ["ink-soft", "surface", 4.5],
    ["ink-muted", "surface", 4.5],
    ["on-primary", "primary", 7],
    ["on-brand", "brand", 4.5],
    ["brand", "surface", 4.5],
    ["verified", "surface", 4.5],
    ["provisional", "surface", 4.5],
    ["disputed", "surface", 4.5],
    ["field-edge", "surface", 3],
  ];

  // Selected cards add a 2px brand ring (ring-brand) so selection is not colour-only: the ring must clear 3:1
  // against the card surface and the page in dark mode (WCAG 1.4.11). Border-only was brand vs field-edge, 2.14:1.
  it.each(["surface", "paper", "sunken"])("dark: the selected-card ring (brand) on %s meets 3:1", (bg) => {
    const merged = { ...light, ...dark };
    expect(contrast(hexOf(merged, "brand"), hexOf(merged, bg))).toBeGreaterThanOrEqual(3);
  });

  it.each(darkPairs)("dark: %s on %s meets %s:1", (fg, bg, minimum) => {
    const merged = { ...light, ...dark };
    expect(contrast(hexOf(merged, fg), hexOf(merged, bg))).toBeGreaterThanOrEqual(minimum);
  });
});

describe("@theme inline mapping", () => {
  const themeStart = css.indexOf("@theme inline");
  const theme = css.slice(themeStart);
  const rootNames = new Set(
    [...block(":root").matchAll(/--([a-z0-9-]+):/g)].map((m) => m[1] as string),
  );

  it("maps every semantic colour utility to a defined root variable", () => {
    const refs = [...theme.matchAll(/--color-[a-z-]+:\s*var\(--([a-z0-9-]+)\)/g)];
    expect(refs.length).toBeGreaterThan(30);
    for (const ref of refs) expect(rootNames.has(ref[1] as string)).toBe(true);
  });

  it("exposes on-primary so the ink button label has a semantic class", () => {
    expect(theme).toContain("--color-on-primary: var(--on-primary)");
  });

  it("defines the three fonts", () => {
    expect(theme).toContain("--font-geist-sans");
    expect(theme).toContain("--font-geist-mono");
    expect(theme).toContain("--font-instrument-serif");
  });
});
