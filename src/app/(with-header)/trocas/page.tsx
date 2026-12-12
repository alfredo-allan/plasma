import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, type LegalSection } from "@/components/legal/LegalPage";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Trocas e Devoluções | Plasma",
  description: "Arrependimento em 7 dias, troca de tamanho e peça com defeito: como funciona na Plasma.",
};

const sections: LegalSection[] = [
  {
    id: "arrependimento",
    title: "Desistiu? 7 dias",
    body: (
      <>
        <p>
          Comprou pelo site e mudou de ideia? Você pode desistir em até <strong>7 dias corridos a partir do recebimento</strong>, sem precisar
          explicar o motivo (art. 49 do Código de Defesa do Consumidor). Vale para peça em promoção também.
        </p>
        <p>
          Devolvemos <strong>tudo o que você pagou, inclusive o frete</strong>, e o frete de volta é por nossa conta: a gente te manda a
          etiqueta de postagem.
        </p>
      </>
    ),
  },
  {
    id: "tamanho",
    title: "Troca de tamanho ou cor",
    body: (
      <>
        <p>
          Não serviu? Trocamos por outro tamanho ou cor em até <strong>{LEGAL.prazoTrocaDias} dias</strong> do recebimento, enquanto houver
          estoque. A peça precisa voltar <strong>sem uso, sem lavagem e com a etiqueta</strong>, junto com a nota de autenticidade que veio
          no pacote.
        </p>
        <p>
          {LEGAL.freteTrocaPorConta === "loja"
            ? "O frete de ida e volta da troca é por nossa conta."
            : "Nessa troca (que é uma cortesia da loja, além do que a lei exige), o frete de envio da peça e o de reenvio ficam por conta do cliente."}{" "}
          Se o tamanho que você quer acabou, você escolhe entre outra peça ou o reembolso.
        </p>
      </>
    ),
  },
  {
    id: "defeito",
    title: "Peça com defeito",
    body: (
      <>
        <p>
          Costura abrindo, estampa com falha, peça diferente do anunciado: você tem <strong>90 dias</strong> para reclamar (art. 26 do CDC). Se o
          defeito só aparecer com o uso, o prazo conta a partir do momento em que ele aparece.
        </p>
        <p>
          Nesse caso o frete de ida e volta é sempre nosso. A gente resolve em até 30 dias; se não der, você escolhe entre uma peça nova
          igual, o dinheiro de volta ou abatimento no preço (art. 18 do CDC).
        </p>
      </>
    ),
  },
  {
    id: "como-pedir",
    title: "Como pedir",
    body: (
      <>
        <ul>
          <li>
            Mande um e-mail para <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a> ou use a página de <Link href="/contato">contato</Link>,
            com o <strong>número do pedido</strong> (PLS-...) e o motivo. Se for defeito, mande fotos.
          </li>
          <li>Respondemos em até 5 dias úteis com a etiqueta de postagem (quando o frete é nosso) e as instruções.</li>
          <li>Embale a peça na embalagem original, se ainda tiver, ou em outra que proteja bem.</li>
        </ul>
      </>
    ),
  },
  {
    id: "reembolso",
    title: "Reembolso",
    body: (
      <>
        <p>O reembolso sai assim que a peça chega e é conferida, pelo mesmo meio do pagamento:</p>
        <ul>
          <li>
            <strong>Pix:</strong> devolvido para a conta que pagou.
          </li>
          <li>
            <strong>Cartão:</strong> estornado pelo Mercado Pago; o crédito aparece na fatura conforme o banco emissor (pode levar até 2 faturas).
          </li>
        </ul>
        <p>Acompanhe tudo pela página do pedido, em Minha conta → Pedidos.</p>
      </>
    ),
  },
];

export default function Page() {
  return (
    <LegalPage
      current="/trocas"
      title="Trocas e Devoluções"
      intro={<p>Sem letra miúda: o que a lei garante e o que a gente faz a mais. Se ficou alguma dúvida, chama a gente antes de postar a peça.</p>}
      sections={sections}
    />
  );
}
