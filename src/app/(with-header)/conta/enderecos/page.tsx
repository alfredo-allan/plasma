import type { Metadata } from "next";
import { Bounded } from "@/components/Bounded";
import { AccountAddressesView } from "@/components/store/AccountAddressesView";

export const metadata: Metadata = { title: "Meus endereços | Plasma", robots: { index: false } };

export default function Page() {
  return (
    <Bounded as="main">
      <AccountAddressesView />
    </Bounded>
  );
}
