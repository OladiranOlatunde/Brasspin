"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SHELL_COPY } from "@/components/copy/shell";
import { cn } from "@/components/cn";
import { isActivePath, NAV_ITEMS, type NavItem, type Role } from "./nav-config";
import { NavIcon } from "./nav-icon";

type BottomTabsProps = {
  role: Role;
  // Already filtered by the feature flags on the server. Defaults to every item.
  items?: readonly NavItem[];
};

export function BottomTabs({ role, items = NAV_ITEMS[role] }: BottomTabsProps) {
  const pathname = usePathname();
  return (
    <nav
      aria-label={SHELL_COPY["nav.label"]}
      className="pb-safe fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface lg:hidden"
    >
      <ul className="flex">
        {items.map((item) => {
          const active = isActivePath(pathname, item);
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "press flex min-h-14 flex-col items-center justify-center gap-1 border-t-2 text-caption",
                  active ? "border-brand text-brand" : "border-transparent text-ink-soft",
                )}
              >
                <NavIcon name={item.icon} size={24} />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
