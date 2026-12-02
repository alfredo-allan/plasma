import Hero from "@/slices/Hero";
import HomeCarousel from "@/slices/HomeCarousel";
import ProductGrid from "@/slices/ProductGrid";
import TeamGrid from "@/slices/TeamGrid";
import TextAndImage from "@/slices/TextAndImage";

// categorias e carrossel vêm do painel - mesmo cache do catálogo (60s, ou na hora quando o painel salva)
export const revalidate = 60;

export default async function Page() {
  return (
    <main>
      <Hero />
      <ProductGrid />
      {/* destaques gerenciados no painel (aba Home) */}
      <HomeCarousel />
      {/* cada seção mostra um produto REAL do catálogo (foto + link pra peça) */}
      <TextAndImage theme="Blue" variation="default" productSlug="moletom-plasma-logo" />
      <TeamGrid />
      <TextAndImage theme="Navy" variation="imageOnLeft" productSlug="bermuda-jeans-plasma-black" />
      <TextAndImage theme="Orange" variation="default" productSlug="camiseta-plasma-incline" />
    </main>
  );
}

// Metadados fixos
export async function generateMetadata() {
  return {
    title: "Plasma | Streetwear com Atitude",
    description: "Camisetas, moletons, bermudas e calças com a identidade Plasma. Streetwear autêntico pra quem vive na rua e no skate.",
  };
}
