import { Bounded } from "@/components/Bounded";
import { Heading } from "@/components/Heading";
import { SlideIn } from "@/components/SlideIn";
import { getHomeSlides } from "@/lib/shop/home";
import { HomeCarouselClient } from "./HomeCarouselClient";

/**
 * Carrossel da home - entre "Nossas Categorias" e a seção azul. Slides vêm
 * do painel (aba Home: foto, título, frase, link, cor). Sem slides
 * cadastrados, mostra automaticamente os produtos do catálogo.
 */
export default async function HomeCarousel() {
  const slides = await getHomeSlides();
  if (slides.length === 0) return null;

  return (
    <Bounded className="overflow-hidden bg-[#1c1b1a] bg-texture text-white bg-blend-multiply">
      <SlideIn>
        <div className="mb-8 flex flex-col items-center gap-2 text-center ~mb-8/12">
          <span className="border border-white/40 px-2.5 py-0.5 text-[11px] uppercase tracking-[0.3em] text-white/70">
            Mais sorte que juízo
          </span>
          <Heading as="h2" size="md">
            Em alta na <span className="text-brand-plasma">Plasma</span>
          </Heading>
        </div>
      </SlideIn>
      <HomeCarouselClient slides={slides} />
    </Bounded>
  );
}
