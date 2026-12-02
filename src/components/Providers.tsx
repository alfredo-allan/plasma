"use client";

import type { ReactNode } from "react";
import { AuthProvider } from "@/context/AuthContext";
import { FavoritesSync } from "@/lib/shop/favorites";

/** Todos os providers client-side do app num lugar só (layout raiz). */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <FavoritesSync />
      {children}
    </AuthProvider>
  );
}
