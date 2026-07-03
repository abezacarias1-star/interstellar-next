"use client";

import { useEffect, useRef } from "react";

import { initStarfield } from "@/lib/starfield";

/**
 * The single app-wide starfield canvas. Mounted once in the root layout so it
 * persists across client-side navigation instead of being torn down and
 * re-created per page. Purely decorative: hidden from assistive tech and
 * transparent to pointer events (see #starfield in globals.css).
 */
export default function Starfield() {
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    cleanupRef.current = initStarfield();
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  return <canvas id="starfield" aria-hidden="true" />;
}
