import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

// Une clases de Tailwind sin choques: la ultima gana
// (cn("h-10 px-4", "h-8") → "px-4 h-8"). Igual que en shadcn/ui.
export function cn(...clases) {
  return twMerge(clsx(clases));
}
