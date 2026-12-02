import type { Metadata } from "next";
import { Suspense } from "react";
import { Bounded } from "@/components/Bounded";
import { LoginView } from "@/components/auth/LoginView";

export const metadata: Metadata = {
  title: "Entrar | Plasma",
  robots: { index: false },
};

export default function LoginPage() {
  return (
    <Bounded as="main">
      {/* useSearchParams (?from=, ?modo=) pede um Suspense em volta */}
      <Suspense fallback={<div className="h-[32rem] animate-pulse bg-black/5" />}>
        <LoginView />
      </Suspense>
    </Bounded>
  );
}
