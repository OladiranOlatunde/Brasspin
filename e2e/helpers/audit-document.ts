/**
 * Dependency-free accessibility audit, written to run in two places:
 *  - in the browser, through `page.evaluate(auditDocument)` (so each function below is fully self-contained: no imports,
 *    no closures over module scope, because Playwright sends the function source to the page);
 *  - in jsdom, through tests/a11y, against the real server-rendered sample pages.
 *
 * It is NOT axe. It checks a short list of structural WCAG failures that need no layout engine. The axe scan
 * (`@axe-core/playwright`) is the complement and is blocked on the dependency (see PR). Each message starts with a
 * stable rule ID so a failure names the rule, not just the element.
 */

export interface AuditOptions {
  /** Check <html lang>. Off for fragments that have no <html>. */
  requireLang?: boolean;
  /** Check a non-empty <title>. */
  requireTitle?: boolean;
  /** Check exactly one main landmark. */
  requireMain?: boolean;
  /** Check the viewport meta does not block zoom. */
  requireViewport?: boolean;
}

export function auditDocument(
  doc: Document = document,
  options: AuditOptions = { requireLang: true, requireTitle: true, requireMain: true, requireViewport: true },
): string[] {
  const found: string[] = [];

  const rendered = (el: Element): boolean => {
    if (el.closest("[hidden], template, noscript")) return false;
    const probe = el as HTMLElement & { checkVisibility?: () => boolean };
    return typeof probe.checkVisibility === "function" ? probe.checkVisibility() : true;
  };
  const describe = (el: Element): string => {
    const id = el.id ? `#${el.id}` : "";
    const cls = typeof el.className === "string" && el.className ? `.${el.className.trim().split(/\s+/).slice(0, 2).join(".")}` : "";
    return `<${el.tagName.toLowerCase()}${id}${cls}>`;
  };
  const textOf = (el: Element): string => (el.textContent ?? "").replace(/\s+/g, " ").trim();
  const referencedText = (el: Element, attribute: string): string =>
    (el.getAttribute(attribute) ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .map((id) => {
        const target = doc.getElementById(id);
        return target ? textOf(target) : "";
      })
      .join(" ")
      .trim();
  const hasName = (el: Element): boolean => {
    if ((el.getAttribute("aria-label") ?? "").trim() !== "") return true;
    if (referencedText(el, "aria-labelledby") !== "") return true;
    if ((el.getAttribute("title") ?? "").trim() !== "") return true;
    if (el instanceof HTMLInputElement && ["submit", "button", "reset"].includes(el.type) && el.value.trim() !== "") return true;
    if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
      const labels = Array.from(el.labels ?? []);
      if (labels.some((label) => textOf(label) !== "")) return true;
      return false;
    }
    if (textOf(el) !== "") return true;
    if (el.querySelector("img[alt]:not([alt=''])")) return true;
    if (el.querySelector("[aria-label]:not([aria-label=''])")) return true;
    return false;
  };

  if (options.requireLang && (doc.documentElement.getAttribute("lang") ?? "").trim() === "") {
    found.push("A11Y-LANG <html> has no lang attribute");
  }
  if (options.requireTitle && doc.title.trim() === "") found.push("A11Y-TITLE the page has no <title>");

  const headings = Array.from(doc.querySelectorAll("h1, h2, h3, h4, h5, h6, [role='heading']")).filter(rendered);
  const h1s = headings.filter((h) => h.tagName === "H1" || (h.getAttribute("role") === "heading" && h.getAttribute("aria-level") === "1"));
  if (h1s.length !== 1) found.push(`A11Y-H1 expected exactly one h1, found ${h1s.length}`);
  let previous = 0;
  for (const heading of headings) {
    const level = /^H[1-6]$/.test(heading.tagName) ? Number(heading.tagName[1]) : Number(heading.getAttribute("aria-level") ?? "2");
    if (previous !== 0 && level > previous + 1) found.push(`A11Y-HEADING-ORDER h${previous} is followed by h${level}: ${describe(heading)}`);
    previous = level;
  }

  const mains = Array.from(doc.querySelectorAll("main, [role='main']")).filter(rendered);
  if (options.requireMain && mains.length !== 1) found.push(`A11Y-MAIN expected exactly one main landmark, found ${mains.length}`);

  const navs = Array.from(doc.querySelectorAll("nav, [role='navigation']")).filter(rendered);
  if (navs.length > 1) {
    for (const nav of navs) {
      const labelled = (nav.getAttribute("aria-label") ?? "").trim() !== "" || referencedText(nav, "aria-labelledby") !== "";
      if (!labelled) found.push(`A11Y-NAV-LABEL several navigation landmarks, this one has no label: ${describe(nav)}`);
    }
  }

  for (const img of Array.from(doc.querySelectorAll("img")).filter(rendered)) {
    if (!img.hasAttribute("alt")) found.push(`A11Y-IMG-ALT image without alt: ${describe(img)}`);
  }
  for (const img of Array.from(doc.querySelectorAll("[role='img']")).filter(rendered)) {
    if (!hasName(img)) found.push(`A11Y-ROLE-IMG role=img without a name: ${describe(img)}`);
  }

  const controls = "input:not([type='hidden']):not([type='submit']):not([type='button']):not([type='reset']):not([type='image']), select, textarea";
  for (const control of Array.from(doc.querySelectorAll(controls)).filter(rendered)) {
    if (!hasName(control)) found.push(`A11Y-CONTROL-NAME form control without a label: ${describe(control)}`);
  }

  for (const button of Array.from(doc.querySelectorAll("button, [role='button'], input[type='submit'], input[type='button']")).filter(rendered)) {
    if (!hasName(button)) found.push(`A11Y-BUTTON-NAME button without an accessible name: ${describe(button)}`);
  }

  for (const link of Array.from(doc.querySelectorAll("a[href]")).filter(rendered)) {
    const href = (link.getAttribute("href") ?? "").trim();
    if (!hasName(link)) found.push(`A11Y-LINK-NAME link without an accessible name: ${describe(link)} ${href}`);
    if (href === "#" || href.toLowerCase().startsWith("javascript:")) found.push(`A11Y-LINK-HREF link that goes nowhere (${href}): ${describe(link)}`);
  }

  const seen = new Map<string, number>();
  for (const el of Array.from(doc.querySelectorAll("[id]"))) seen.set(el.id, (seen.get(el.id) ?? 0) + 1);
  for (const [id, count] of seen) if (id !== "" && count > 1) found.push(`A11Y-DUPLICATE-ID id "${id}" is used ${count} times`);

  for (const el of Array.from(doc.querySelectorAll("[aria-labelledby], [aria-describedby]"))) {
    for (const attribute of ["aria-labelledby", "aria-describedby"]) {
      for (const id of (el.getAttribute(attribute) ?? "").split(/\s+/).filter(Boolean)) {
        if (!doc.getElementById(id)) found.push(`A11Y-ARIA-REF ${attribute} points at a missing id "${id}": ${describe(el)}`);
      }
    }
  }

  for (const el of Array.from(doc.querySelectorAll("[tabindex]"))) {
    if (Number(el.getAttribute("tabindex")) > 0) found.push(`A11Y-TABINDEX positive tabindex: ${describe(el)}`);
  }

  if (options.requireViewport) {
    const viewport = doc.querySelector("meta[name='viewport']")?.getAttribute("content") ?? "";
    if (/user-scalable\s*=\s*(no|0)/i.test(viewport) || /maximum-scale\s*=\s*1(\.0)?(\s|,|$)/i.test(viewport)) {
      found.push(`A11Y-ZOOM the viewport meta blocks zoom: ${viewport}`);
    }
  }

  return found;
}

/**
 * Touch targets under `minPx` (FES-001: 44 px). Needs real layout, so it runs in the browser only. A checkbox or radio
 * is measured by its label, which is what the finger hits. Inline links inside running text are exempt (WCAG 2.5.8).
 */
export function smallTargets(minPx: number = 44): string[] {
  const found: string[] = [];
  const selector = "button, [role='button'], [role='tab'], summary, select, textarea, input:not([type='hidden']), nav a, header a";
  for (const el of Array.from(document.querySelectorAll<HTMLElement>(selector))) {
    const probe = el as HTMLElement & { checkVisibility?: () => boolean };
    if (typeof probe.checkVisibility === "function" && !probe.checkVisibility()) continue;
    if (el.closest("[aria-hidden='true']")) continue;
    const isChoice = el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio");
    const box = (isChoice ? (el.closest("label") ?? el) : el).getBoundingClientRect();
    if (box.width <= 1 && box.height <= 1) continue;
    if (box.width < minPx - 0.5 || box.height < minPx - 0.5) {
      const name = (el.getAttribute("aria-label") ?? el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
      found.push(`A11Y-TARGET-SIZE ${el.tagName.toLowerCase()} "${name}" is ${Math.round(box.width)}x${Math.round(box.height)}, under ${minPx}`);
    }
  }
  return found;
}
