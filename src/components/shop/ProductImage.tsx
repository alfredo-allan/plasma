"use client";

import Image, { ImageProps } from "next/image";
import { useState } from "react";
import { CATEGORY_FALLBACK_IMAGE } from "@/lib/shop/mock-data";
import { CategorySlug } from "@/lib/shop/types";

type Props = Omit<ImageProps, "src" | "onError"> & {
  src: string;
  category: CategorySlug;
};

/**
 * Wrapper de <Image> preparado pro "sistema flexível de placeholders"
 * pedido no briefing: se a foto real em `public/assets/products/**` ainda
 * não existir (404), cai automaticamente numa imagem de categoria que já
 * existe no projeto, em vez de mostrar um quadrado quebrado.
 *
 * Assim que as fotos de verdade forem adicionadas na pasta certa (ver nota
 * no fim da resposta), este componente já passa a mostrá-las sem precisar
 * mudar nada.
 */
export function ProductImage({ src, category, alt, ...props }: Props) {
  // Guarda QUAL src falhou (não "a imagem atual"): quando o `src` muda -
  // trocar de cor, de miniatura - a foto nova aparece na hora. (Bug antigo:
  // o estado copiava o primeiro src e ignorava as trocas seguintes.)
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const current = failedSrc === src ? CATEGORY_FALLBACK_IMAGE[category] : src;

  return <Image {...props} alt={alt} src={current} onError={() => setFailedSrc(src)} />;
}
