import type { Metadata } from "next";
import { Bounded } from "@/components/Bounded";
import { AuthenticityView } from "@/components/store/AuthenticityView";

export const metadata: Metadata = { title: "Autenticidade Plasma | Plasma", robots: { index: false } };

export default function Page() {
  return (
    <Bounded as="main">
      <AuthenticityView />
    </Bounded>
  );
}
