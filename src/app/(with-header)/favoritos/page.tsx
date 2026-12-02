import type { Metadata } from "next";
import { Bounded } from "@/components/Bounded";
import { FavoritesView } from "@/components/store/FavoritesView";

export const metadata: Metadata = { title: "Favoritos | Plasma", robots: { index: false } };

export default function Page() {
  return (
    <Bounded as="main">
      <FavoritesView />
    </Bounded>
  );
}
