import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Stock tailwind-merge reads `text-label` or `text-title-3` as a colour and drops it when a colour class follows
// (`text-label text-on-primary` lost its size). Our type scale and shadows are custom tokens, so name them here.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "display",
            "title-1",
            "title-2",
            "title-3",
            "body-lg",
            "body",
            "label",
            "caption",
            "micro",
            "num-xl",
            "num-lg",
            "num",
          ],
        },
      ],
      shadow: [{ shadow: ["key", "float", "sheet"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
