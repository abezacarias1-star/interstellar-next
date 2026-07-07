import type { HTMLAttributes } from "react";
import type { LucideIcon } from "lucide-react";

interface IconProps extends HTMLAttributes<HTMLElement> {
  /** The lucide icon component to render, e.g. `icon={Rocket}`. */
  icon: LucideIcon;
}

/**
 * Glyph-compatible lucide icon. Renders the SVG inside an `<i class="icon">`
 * whose SVG is sized 1em × 1em, so the icon inherits `font-size` and `color`
 * exactly like the Font Awesome glyphs it replaced — every existing
 * `.something i { font-size/color }` rule in globals.css keeps working.
 * Decorative by default (aria-hidden); pass aria-* props to override.
 */
export default function Icon({ icon: Glyph, className, ...rest }: IconProps) {
  return (
    <i
      className={className ? `icon ${className}` : "icon"}
      aria-hidden="true"
      {...rest}
    >
      <Glyph />
    </i>
  );
}
