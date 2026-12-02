import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminView } from "@/components/admin/AdminView";

export const metadata: Metadata = {
  title: "Painel | Plasma",
  robots: { index: false, follow: false },
};

/** Protegido no servidor pelo `src/middleware.ts` (só admin chega aqui). */
export default function AdminPage() {
  return (
    // useSearchParams (?aba=) pede um Suspense em volta
    <Suspense fallback={<div className="min-h-screen bg-[#1c1b1a]" />}>
      <AdminView />
    </Suspense>
  );
}
