import type { JSX } from "react";
import { Bounded } from "@/components/Bounded";
import { Heading } from "@/components/Heading";
import { SkateboardProduct } from "./SkateboardProduct";
import { SlideIn } from "@/components/SlideIn";
import { getHomeCategories } from "@/lib/shop/home";

// Textos fixos - você pode editar aqui
const PRODUCT_GRID_TEXTS = {
  heading: "Nossas Categorias",
  body: "Streetwear com atitude. Encontre a peça que combina com o seu estilo."
};

/**
 * "Nossas Categorias" - os cards vêm do painel (aba Home: foto, nome, frase,
 * ordem e se aparece na home). Sem backend, mostra as 4 categorias fixas.
 */
const ProductGrid = async (): Promise<JSX.Element> => {
  const categories = await getHomeCategories();

  return (
    <Bounded className="bg-texture bg-brand-gray">
      <SlideIn>
        <Heading className="text-center ~mb-4/6" as="h2">
          {PRODUCT_GRID_TEXTS.heading}
        </Heading>
      </SlideIn>

      <SlideIn>
        <div className="text-center ~mb-6/10">
          <p>{PRODUCT_GRID_TEXTS.body}</p>
        </div>
      </SlideIn>

      <div className="grid w-full grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2">
        {categories.map((category) => (
          <SkateboardProduct key={category.id} category={category} />
        ))}
      </div>
    </Bounded>
  );
};

export default ProductGrid;
