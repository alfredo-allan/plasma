/** Formato de cor do backend Flask (`ColorVariant.to_dict()`). */
export interface ColorVariant {
  name: string;
  hex: string;
  imageUrl: string;
  /** "Listar esta cor na grade principal" - card próprio na vitrine */
  listSeparately?: boolean;
}
