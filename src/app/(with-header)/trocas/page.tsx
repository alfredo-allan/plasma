import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, type LegalSection } from "@/components/legal/LegalPage";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Trocas e Devoluções | Plasma",
  description: "Arrependimento em 7 dias, troca de tamanho e peça com defeito: como funciona na Plasma.",
};

const troca = LEGAL.freteTrocaPorConta === "loja" ? "Loja" : "Cliente";

const sections: LegalSection[] = [
  {
    id: "quem-paga",
    title: "Quem paga o frete",
    body: (
      <>
        <p>O resumo de tudo que está abaixo, sem letra miúda:</p>
        <div className="not-prose -mx-1 overflow-x-auto">
          <table className="w-full min-w-[520px] border-2 border-black text-left text-sm" data-testid="frete-devolucao">
            <thead className="bg-black text-white">
              <tr>
                <th className="px-3 py-2">Situação</th>
                <th className="px-3 py-2">Prazo</th>
                <th className="px-3 py-2">Frete de volta</th>
                <th className="px-3 py-2">Frete de reenvio</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t-2 border-black">
                <td className="px-3 py-2 font-bold">Desisti da compra</td>
                <td className="px-3 py-2">7 dias</td>
                <td className="px-3 py-2"><strong className="text-brand-plasma">Loja</strong> (mandamos a etiqueta)</td>
                <td className="px-3 py-2">Não tem: devolvemos tudo, inclusive o frete que você pagou</td>
              </tr>
              <tr className="border-t-2 border-black">
                <td className="px-3 py-2 font-bold">Peça com defeito</td>
                <td className="px-3 py-2">90 dias</td>
                <td className="px-3 py-2"><strong className="text-brand-plasma">Loja</strong> (mandamos a etiqueta)</td>
                <td className="px-3 py-2"><strong className="text-brand-plasma">Loja</strong></td>
              </tr>
              <tr className="border-t-2 border-black">
                <td className="px-3 py-2 font-bold">Troca de tamanho ou cor</td>
                <td className="px-3 py-2">{LEGAL.prazoTrocaDias} dias</td>
                <td className="px-3 py-2"><strong>{troca}</strong>{troca === "Cliente" ? " (você posta e informa o rastreio)" : ""}</td>
                <td className="px-3 py-2"><strong>{troca}</strong></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>Os prazos contam a partir do dia em que o pedido foi entregue.</p>
      </>
    ),
  },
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
            Entre em <Link href="/conta/pedidos">Minha conta → Pedidos</Link>, abra o pedido entregue e clique em{" "}
            <strong>Trocar ou devolver</strong>. Escolha o motivo, as peças e (na troca) o tamanho novo.
          </li>
          <li>Respondemos em até 5 dias úteis. Quando o frete é nosso, a etiqueta de postagem aparece no próprio pedido e chega por e-mail.</li>
          <li>
            Quando o frete é seu (troca de tamanho/cor), poste pelos Correios ou transportadora de sua preferência e informe o código de
            rastreio no pedido.
          </li>
          <li>Embale a peça na embalagem original, se ainda tiver, ou em outra que proteja bem. Cada etapa chega por e-mail e aparece no site.</li>
          <li>
            Sem acesso à conta? Mande um e-mail para <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a> com o número do pedido (PLS-...).
          </li>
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
