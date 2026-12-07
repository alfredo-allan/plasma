import type { Metadata } from "next";
import { Bounded } from "@/components/Bounded";
import { ReviewInviteView } from "@/components/store/ReviewInviteView";

export const metadata: Metadata = {
  title: "Avaliar peça | Plasma",
  description: "Conta pra gente como ficou a sua peça Plasma.",
  // link pessoal de convite - nunca indexar
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <Bounded as="main">
      <ReviewInviteView token={token} />
    </Bounded>
  );
}
