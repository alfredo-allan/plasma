import type { Metadata } from "next";
import { Bounded } from "@/components/Bounded";
import { AccountView } from "@/components/auth/AccountView";

export const metadata: Metadata = {
  title: "Minha conta | Plasma",
  robots: { index: false },
};

export default function ContaPage() {
  return (
    <Bounded as="main">
      <AccountView />
    </Bounded>
  );
}
