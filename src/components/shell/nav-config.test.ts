import { describe, expect, it } from "vitest";
import { isActivePath, NAV_ITEMS, navItemsFor, type Role } from "./nav-config";

const roles: Role[] = ["creator", "founder"];

describe("NAV_ITEMS (FES-001 section 12.1)", () => {
  it("has exactly four tabs per role", () => {
    for (const role of roles) expect(NAV_ITEMS[role]).toHaveLength(4);
  });

  it("uses the specified tab names in order", () => {
    expect(NAV_ITEMS.creator.map((item) => item.label)).toEqual(["Browse", "Deals", "Earnings", "Profile"]);
    expect(NAV_ITEMS.founder.map((item) => item.label)).toEqual(["Offers", "Deals", "Results", "Settings"]);
  });

  it("gives every tab a unique href within a role", () => {
    for (const role of roles) {
      const hrefs = NAV_ITEMS[role].map((item) => item.href);
      expect(new Set(hrefs).size).toBe(hrefs.length);
    }
  });

  it("keeps founder tabs under /founder and creator tabs under /creator, except the public board", () => {
    for (const item of NAV_ITEMS.founder) expect(item.href.startsWith("/founder/")).toBe(true);
    for (const item of NAV_ITEMS.creator) {
      expect(item.href === "/offers" || item.href.startsWith("/creator/")).toBe(true);
    }
  });

  it("uses a different icon for every tab within a role", () => {
    for (const role of roles) {
      const icons = NAV_ITEMS[role].map((item) => item.icon);
      expect(new Set(icons).size).toBe(icons.length);
    }
  });
});

describe("isActivePath", () => {
  const [offers, deals] = NAV_ITEMS.founder;
  const [browse] = NAV_ITEMS.creator;

  it("matches the exact path and nested paths", () => {
    expect(isActivePath("/founder/offers", offers!)).toBe(true);
    expect(isActivePath("/founder/offers/new", offers!)).toBe(true);
  });

  it("does not match a sibling that only shares a prefix of characters", () => {
    expect(isActivePath("/founder/offers-archive", offers!)).toBe(false);
    expect(isActivePath("/founder/deals", offers!)).toBe(false);
    expect(isActivePath("/founder/deals", deals!)).toBe(true);
  });

  it("marks Browse active on the public board and an offer page", () => {
    expect(isActivePath("/offers", browse!)).toBe(true);
    expect(isActivePath("/offers/launch-week-push", browse!)).toBe(true);
    expect(isActivePath("/creator/deals", browse!)).toBe(false);
  });
});

describe("navItemsFor (feature flags)", () => {
  const off = { boardEnabled: false, applicationsEnabled: false };
  it("drops Browse for creators while the board is off, and nothing else", () => {
    expect(navItemsFor("creator", off).map((item) => item.label)).toEqual(["Deals", "Earnings", "Profile"]);
    expect(navItemsFor("founder", off)).toHaveLength(4);
  });
  it("keeps all four creator items when the board is on", () => {
    expect(navItemsFor("creator", { ...off, boardEnabled: true })).toHaveLength(4);
  });
});
