"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { notePathname } from "@/lib/in-app-history";

export function RouteTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  useEffect(() => notePathname(pathname), [pathname]);

  return (
    <div key={pathname} className="route-transition-shell">
      {children}
    </div>
  );
}

