"use client";

import { useEffect, useRef } from "react";

import { initStarfield } from "@/lib/starfield";

/**
 * Client-side nebula backdrop for the employer shell. The student pages each
 * init the starfield inside their own client components; the employer side
 * mounts it once here in the /employer layout so employer pages can stay
 * server components.
 */
export default function EmployerStarfield() {
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    cleanupRef.current = initStarfield();
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  return <canvas id="starfield" />;
}
