import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, SupplierInfo, type LegalSection } from "@/components/legal/LegalPage";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Termos de Uso | Plasma",
  description: "Regras de compra, entrega, pagamento e uso do site da Plasma.",
};

const sections: LegalSection[] = [
  {
    id: "quem-somos",
    title: "Quem somos",
    body: (
      <>
        <p>
          A {LEGAL.marca} é uma marca de roupas de skate de São Paulo. Estes termos valem para quem navega e compra em {LEGAL.site}. Ao usar o
          site ou finalizar uma compra, você concorda com eles. Eles não tiram nenhum direito que o Código de Defesa do Consumidor te dá.
        </p>
        <SupplierInfo />
      </>
    ),
  },
  {
    id: "conta",
    title: "Sua conta",
    body: (
      <ul>
        <li>Para comprar você cria uma conta com dados verdadeiros e mantém a senha só com você.</li>
        <li>Você é responsável pelo que for feito com a sua conta; se suspeitar de acesso indevido, troque a senha e nos avise.</li>
        <li>Podemos suspender contas usadas para fraude, abuso ou para burlar estes termos.</li>
      </ul>
    ),
  },
  {
    id: "precos",
    title: "Preços, estoque e pedido",
    body: (
      <ul>
        <li>Preços em reais, com o frete mostrado à parte antes de você pagar. O total que você vê no checkout é o que você paga.</li>
        <li>
          O pedido só é confirmado quando o pagamento é aprovado. Se uma peça esgotar no meio do caminho (por exemplo, duas pessoas comprando
          a última ao mesmo tempo), avisamos e devolvemos o valor integral.
        </li>
        <li>Erros evidentes de preço (como um valor claramente digitado errado) podem levar ao cancelamento com reembolso total.</li>
      </ul>
    ),
  },
  {
    id: "pagamento",
    title: "Pagamento",
    body: (
      <p>
        Aceitamos Pix e cartão de crédito, processados pelo Mercado Pago. O Pix tem prazo para ser pago; se vencer, o pedido é cancelado
        sozinho e as peças voltam ao estoque. Não guardamos dados do seu cartão.
      </p>
    ),
  },
  {
    id: "entrega",
    title: "Entrega",
    body: (
      <ul>
        <li>
          Enviamos pelo Melhor Envio, com a transportadora que você escolher no checkout. O prazo mostrado é estimado pela transportadora e
          começa a contar quando o pedido é postado.
        </li>
        <li>Você acompanha cada etapa (pago, separado, embalado, enviado, entregue) na página do pedido e por e-mail.</li>
        <li>Confira o endereço antes de pagar: entrega em endereço errado informado pelo cliente pode gerar novo frete.</li>
        <li>Em São Paulo também dá para combinar a retirada ou entrega direto com a loja.</li>
      </ul>
    ),
  },
  {
    id: "autenticidade",
    title: "Nota de autenticidade",
    body: (
      <p>
        Cada peça vai com uma nota de autenticidade (uma cédula antiga com número de série), vinculada ao seu pedido. Qualquer pessoa pode
        conferir se uma peça é original pelo número; você vê as suas em Minha conta → Autenticidade. A nota é um item de coleção que acompanha a
        peça, não tem valor monetário e não pode ser trocada por dinheiro.
      </p>
    ),
  },
  {
    id: "trocas",
    title: "Trocas e devoluções",
    body: (
      <p>
        Arrependimento em 7 dias, troca de tamanho e peça com defeito estão explicados em <Link href="/trocas">Trocas e Devoluções</Link>.
      </p>
    ),
  },
  {
    id: "avaliacoes",
    title: "Avaliações",
    body: (
      <ul>
        <li>Só avalia quem recebeu a peça (pela conta) ou quem recebeu um convite da loja.</li>
        <li>
          Ao publicar, você autoriza a {LEGAL.marca} a exibir sua nota, comentário, foto e Instagram no site. Você pode pedir para tirar quando
          quiser.
        </li>
        <li>Podemos ocultar avaliações com ofensa, dados pessoais de terceiros, spam ou conteúdo que não tenha a ver com a peça.</li>
      </ul>
    ),
  },
  {
    id: "marca",
    title: "Marca e conteúdo",
    body: (
      <p>
        Nome, logo, estampas, fotos e textos do site são da {LEGAL.marca} ou usados com permissão. Não é permitido copiar, revender ou usar a marca
        sem autorização. Viu algo nosso sendo usado sem permissão? Avisa a gente.
      </p>
    ),
  },
  {
    id: "privacidade",
    title: "Privacidade",
    body: (
      <p>
        Como tratamos seus dados está na <Link href="/privacidade">Política de Privacidade</Link>.
      </p>
    ),
  },
  {
    id: "mudancas",
    title: "Mudanças e contato",
    body: (
      <p>
        Podemos atualizar estes termos; a versão que vale para a sua compra é a do dia em que você fez o pedido. Dúvidas, reclamações ou pedidos:{" "}
        <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a> - respondemos em até 5 dias úteis.
      </p>
    ),
  },
];

export default function Page() {
  return (
    <LegalPage
      current="/termos"
      title="Termos de Uso"
      intro={<p>As regras do jogo para comprar na {LEGAL.marca}. Curto e direto - o que importa de verdade está aqui.</p>}
      sections={sections}
    />
  );
}
