// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { auditDocument, smallTargets } from "../../e2e/helpers/audit-document";

function parse(html: string): Document {
  return new DOMParser().parseFromString(html, "text/html");
}

const GOOD = `<!doctype html><html lang="en"><head><title>Offers</title><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body><a href="#main">Skip to content</a>
<nav aria-label="Main"><a href="/offers">Browse</a></nav>
<nav aria-label="Footer"><a href="/terms">Terms</a></nav>
<main id="main"><h1>Offers</h1><h2>Results</h2>
<form><label for="a">Angle</label><textarea id="a"></textarea>
<input aria-label="Search"><button type="submit">Send</button></form>
<img src="/x.png" alt=""><a href="/offers/one">One offer</a></main></body></html>`;

describe("auditDocument: a correct page has no violations", () => {
  it("passes", () => {
    expect(auditDocument(parse(GOOD))).toEqual([]);
  });
});

describe("auditDocument: every rule fires on the page it is written for", () => {
  const cases: Array<[string, string, string]> = [
    ["A11Y-LANG", GOOD.replace(' lang="en"', ""), "no lang"],
    ["A11Y-TITLE", GOOD.replace("<title>Offers</title>", ""), "no title"],
    ["A11Y-H1", GOOD.replace("<h1>Offers</h1>", ""), "no h1"],
    ["A11Y-H1", GOOD.replace("<h2>Results</h2>", "<h1>Again</h1>"), "two h1"],
    ["A11Y-HEADING-ORDER", GOOD.replace("<h2>Results</h2>", "<h3>Results</h3>"), "h1 then h3"],
    ["A11Y-MAIN", GOOD.replace("<main", "<div").replace("</main>", "</div>"), "no main"],
    ["A11Y-NAV-LABEL", GOOD.replace('<nav aria-label="Footer">', "<nav>"), "second nav without a label"],
    ["A11Y-IMG-ALT", GOOD.replace('alt=""', ""), "img without alt"],
    ["A11Y-CONTROL-NAME", GOOD.replace('<input aria-label="Search">', "<input>"), "input without a label"],
    ["A11Y-CONTROL-NAME", GOOD.replace('<label for="a">Angle</label>', ""), "textarea without a label"],
    ["A11Y-BUTTON-NAME", GOOD.replace(">Send</button>", "></button>"), "empty button"],
    ["A11Y-LINK-NAME", GOOD.replace(">One offer</a>", "></a>"), "empty link"],
    ["A11Y-LINK-HREF", GOOD.replace('href="/offers/one"', 'href="#"'), "link to #"],
    ["A11Y-LINK-HREF", GOOD.replace('href="/offers/one"', 'href="javascript:void(0)"'), "javascript link"],
    ["A11Y-DUPLICATE-ID", GOOD.replace('<input aria-label="Search">', '<input id="a" aria-label="Search">'), "duplicate id"],
    ["A11Y-ARIA-REF", GOOD.replace('<input aria-label="Search">', '<input aria-label="Search" aria-describedby="gone">'), "missing aria reference"],
    ["A11Y-TABINDEX", GOOD.replace("<button", '<button tabindex="3"'), "positive tabindex"],
    ["A11Y-ZOOM", GOOD.replace("initial-scale=1", "user-scalable=no"), "zoom blocked"],
    ["A11Y-ZOOM", GOOD.replace("initial-scale=1", "maximum-scale=1"), "zoom capped at 1"],
  ];

  it.each(cases)("%s: %s", (rule, html) => {
    const violations = auditDocument(parse(html));
    expect(violations.some((message) => message.startsWith(rule)), `${rule} not in ${JSON.stringify(violations)}`).toBe(true);
  });

  it("does not report a rule that is not broken", () => {
    const violations = auditDocument(parse(GOOD.replace('alt=""', "")));
    expect(violations.map((message) => message.split(" ")[0])).toEqual(["A11Y-IMG-ALT"]);
  });

  it("accepts a name from aria-labelledby and from an icon with a label", () => {
    const html = GOOD.replace(
      "<button type=\"submit\">Send</button>",
      '<span id="n">Send</span><button aria-labelledby="n"></button><button><svg aria-label="Close"></svg></button>',
    );
    expect(auditDocument(parse(html))).toEqual([]);
  });

  it("ignores hidden content", () => {
    const html = GOOD.replace("</main>", '<div hidden><h1>Second</h1><img src="y.png"></div></main>');
    expect(auditDocument(parse(html))).toEqual([]);
  });

  it("can skip the document-level rules for a fragment", () => {
    const fragment = parse("<body><h1>Only a fragment</h1></body>");
    expect(auditDocument(fragment, { requireLang: false, requireTitle: false, requireMain: false, requireViewport: false })).toEqual([]);
  });
});

describe("smallTargets", () => {
  function place(html: string, sizes: Record<string, [number, number]>): void {
    document.body.innerHTML = html;
    for (const [selector, [width, height]] of Object.entries(sizes)) {
      const el = document.querySelector(selector);
      if (!el) throw new Error(`missing ${selector}`);
      el.getBoundingClientRect = () => ({ width, height, top: 0, left: 0, right: width, bottom: height, x: 0, y: 0, toJSON: () => ({}) });
    }
  }

  it("flags a 32 px button and passes a 44 px one", () => {
    place('<button id="a">Small</button><button id="b">Big</button>', { "#a": [80, 32], "#b": [80, 44] });
    const found = smallTargets();
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("Small");
  });

  it("measures a checkbox by its label", () => {
    place('<label id="l"><input id="c" type="checkbox"> I agree</label>', { "#l": [300, 44], "#c": [20, 20] });
    expect(smallTargets()).toEqual([]);
    place('<label id="l"><input id="c" type="checkbox"> I agree</label>', { "#l": [300, 24], "#c": [20, 20] });
    expect(smallTargets()).toHaveLength(1);
  });

  it("ignores a visually hidden element and an inline link in running text", () => {
    place('<button id="h">Skip</button><p>Read the <a id="i" href="/t">terms</a> first.</p>', { "#h": [1, 1], "#i": [40, 18] });
    expect(smallTargets()).toEqual([]);
  });

  it("flags a navigation link that is too small", () => {
    place('<nav><a id="n" href="/offers">Browse</a></nav>', { "#n": [60, 30] });
    expect(smallTargets()).toHaveLength(1);
  });
});
