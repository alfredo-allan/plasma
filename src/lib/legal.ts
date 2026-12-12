/**
 * Dados da loja usados nas páginas legais (Termos, Privacidade, Trocas) e
 * exigidos pelo Decreto 7.962/2013 (comércio eletrônico): nome empresarial,
 * CNPJ (ou CPF do responsável) e endereço físico e eletrônico.
 *
 * PREENCHA os campos vazios - campo vazio simplesmente não aparece na página
 * (melhor do que mostrar dado inventado). Trocou alguma regra comercial
 * (prazo de troca, quem paga o frete)? É aqui também.
 */
export const LEGAL = {
  marca: "Plasma",
  /** Razão social (ou nome completo do responsável, se for pessoa física/MEI) */
  razaoSocial: "",
  /** "00.000.000/0001-00" (ou CPF do responsável) */
  documento: "",
  /** Endereço físico completo (pode ser o comercial/fiscal) */
  endereco: "",
  cidade: "São Paulo/SP",
  email: "contato@plasmaftw.com",
  site: "www.plasmaftw.com",
  /** Data da última revisão destas páginas (aparece no topo de cada uma) */
  atualizadoEm: "12 de dezembro de 2026",

  // --- regras comerciais (política da loja, além do que a lei exige) ---
  /** Troca de tamanho/cor (peça sem uso, com etiqueta), contada do recebimento */
  prazoTrocaDias: 30,
  /** Quem paga o frete da troca de tamanho/cor (arrependimento e defeito: sempre a loja) */
  freteTrocaPorConta: "cliente" as "cliente" | "loja",
} as const;
