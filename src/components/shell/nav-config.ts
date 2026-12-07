import { SHELL_COPY } from "@/components/copy/shell";
import { isPathEnabled, type FeatureFlags } from "@/config/feature-flags";

export type Role = "creator" | "founder";

export type NavIconName =
  | "search"
  | "briefcase"
  | "receipt"
  | "user"
  | "tag"
  | "bar-chart"
  | "sliders";

export type NavItem = {
  label: string;
  href: string;
  icon: NavIconName;
  matchPrefixes: readonly string[];
};

// FES-001 section 12.1: the same four slots in the same positions for both roles.
export const NAV_ITEMS: Record<Role, readonly NavItem[]> = {
  creator: [
    { label: SHELL_COPY["nav.creator.browse"], href: "/offers", icon: "search", matchPrefixes: ["/offers", "/creator/browse"] },
    { label: SHELL_COPY["nav.creator.deals"], href: "/creator/deals", icon: "briefcase", matchPrefixes: ["/creator/deals"] },
    { label: SHELL_COPY["nav.creator.earnings"], href: "/creator/earnings", icon: "receipt", matchPrefixes: ["/creator/earnings"] },
    { label: SHELL_COPY["nav.creator.profile"], href: "/creator/profile", icon: "user", matchPrefixes: ["/creator/profile"] },
  ],
  founder: [
    { label: SHELL_COPY["nav.founder.offers"], href: "/founder/offers", icon: "tag", matchPrefixes: ["/founder/offers"] },
    { label: SHELL_COPY["nav.founder.deals"], href: "/founder/deals", icon: "briefcase", matchPrefixes: ["/founder/deals"] },
    { label: SHELL_COPY["nav.founder.results"], href: "/founder/results", icon: "bar-chart", matchPrefixes: ["/founder/results"] },
    { label: SHELL_COPY["nav.founder.settings"], href: "/founder/settings", icon: "sliders", matchPrefixes: ["/founder/settings"] },
  ],
};

export function isActivePath(pathname: string, item: NavItem): boolean {
  return item.matchPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

// The items a role sees under the current feature flags (founder decision 2, 5 Dec). While the board
// is off, creators lose "Browse" because /offers answers 404. Pass the flags in; do not read them here.
export function navItemsFor(role: Role, flags: FeatureFlags): readonly NavItem[] {
  return NAV_ITEMS[role].filter((item) => isPathEnabled(item.href, flags));
}
