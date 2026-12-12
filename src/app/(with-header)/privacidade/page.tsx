import type { Metadata } from "next";
import { LegalPage, SupplierInfo, type LegalSection } from "@/components/legal/LegalPage";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Política de Privacidade | Plasma",
  description: "Quais dados a Plasma coleta, por quê, com quem compartilha e como você exerce seus direitos (LGPD).",
};

const sections: LegalSection[] = [
  {
    id: "quem",
    title: "Quem cuida dos seus dados",
    body: (
      <>
        <p>
          A {LEGAL.marca} é a controladora dos dados pessoais tratados neste site, nos termos da Lei Geral de Proteção de Dados (Lei
          13.709/2018 - LGPD). Para qualquer assunto de privacidade, inclusive pedidos sobre os seus dados, o canal é{" "}
          <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>.
        </p>
        <SupplierInfo />
      </>
    ),
  },
  {
    id: "o-que",
    title: "O que coletamos",
    body: (
      <ul>
        <li>
          <strong>Conta:</strong> nome, e-mail, senha (guardada só como hash, ninguém consegue ler), telefone e foto de perfil, se você
          enviar.
        </li>
        <li>
          <strong>Compra e entrega:</strong> endereços, CPF ou CNPJ de quem recebe (exigido pela transportadora para emitir a etiqueta), itens,
          valores e o histórico do pedido.
        </li>
        <li>
          <strong>Pagamento:</strong> o pagamento é feito no Mercado Pago. Nós <strong>não recebemos nem guardamos</strong> o número do seu
          cartão; ficamos só com o status e o identificador do pagamento.
        </li>
        <li>
          <strong>O que você publica:</strong> avaliações (nota, comentário, foto e Instagram, se você informar), que aparecem na página do
          produto com o seu primeiro nome.
        </li>
        <li>
          <strong>Interesse:</strong> favoritos, pedidos de &quot;avise-me&quot; quando uma peça volta ao estoque e mensagens do formulário de
          contato.
        </li>
        <li>
          <strong>Técnicos:</strong> endereço IP e registros de acesso, usados para segurança (por exemplo, limitar tentativas de login) e
          guardados pelo prazo do Marco Civil da Internet.
        </li>
      </ul>
    ),
  },
  {
    id: "por-que",
    title: "Para que usamos",
    body: (
      <ul>
        <li>
          <strong>Entregar o que você comprou</strong> - processar pagamento, emitir etiqueta, enviar e dar suporte (execução do contrato).
        </li>
        <li>
          <strong>Te avisar sobre o pedido</strong> - e-mails e avisos no site a cada etapa: pago, separado, enviado, entregue.
        </li>
        <li>
          <strong>Cumprir a lei</strong> - guardar registros fiscais e de consumo pelo prazo exigido (obrigação legal).
        </li>
        <li>
          <strong>Segurança e prevenção a fraude</strong> - proteger sua conta e a loja (legítimo interesse).
        </li>
        <li>
          <strong>Avisos que você pediu</strong> - &quot;avise-me&quot;, convite para avaliar uma peça que você recebeu.
        </li>
      </ul>
    ),
  },
  {
    id: "compartilhamento",
    title: "Com quem compartilhamos",
    body: (
      <>
        <p>Só com quem precisa para a loja funcionar - nunca vendemos dados:</p>
        <ul>
          <li>
            <strong>Mercado Pago</strong> - processa o pagamento (Pix e cartão).
          </li>
          <li>
            <strong>Melhor Envio e a transportadora escolhida</strong> (Correios, Jadlog...) - nome, endereço, CPF/CNPJ e telefone de quem
            recebe, para cotar o frete, emitir a etiqueta e entregar.
          </li>
          <li>
            <strong>Hospedagem</strong> - o site roda na Vercel e a nossa API, o banco de dados e o e-mail ficam na KingHost.
          </li>
          <li>
            <strong>Busca de CEP</strong> - ao digitar um CEP, o seu navegador consulta o ViaCEP (ou a BrasilAPI) para preencher o endereço.
          </li>
          <li>Autoridades, quando a lei ou uma ordem judicial exigir.</li>
        </ul>
      </>
    ),
  },
  {
    id: "navegador",
    title: "Cookies e o que fica no seu navegador",
    body: (
      <>
        <p>
          <strong>Não usamos cookies de publicidade nem de rastreamento.</strong> O que fica no seu navegador é só o necessário para o site
          funcionar:
        </p>
        <ul>
          <li>
            <strong>Sessão de login</strong> (cookie protegido, invisível para scripts): mantém você logado por até 30 dias, renovados enquanto
            você usa o site. Sai quando você clica em &quot;Sair&quot;.
          </li>
          <li>
            <strong>Aviso de sessão</strong> (cookie sem dado pessoal): só indica que existe um login, para o site recuperá-lo no iPhone.
          </li>
          <li>
            <strong>Armazenamento local:</strong> carrinho, favoritos de visitante e preferências da tela (se a animação de entrada já foi
            vista, quais avisos você já viu).
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "quanto-tempo",
    title: "Por quanto tempo guardamos",
    body: (
      <ul>
        <li>Dados da conta: enquanto ela existir. Pediu a exclusão, apagamos o que a lei não obriga a manter.</li>
        <li>Pedidos e dados fiscais: pelo prazo da legislação fiscal e de consumo (em geral, 5 anos).</li>
        <li>Registros de acesso: pelo prazo do Marco Civil da Internet (6 meses).</li>
        <li>Avaliações: enquanto estiverem publicadas; você pode pedir para tirar.</li>
      </ul>
    ),
  },
  {
    id: "direitos",
    title: "Seus direitos",
    body: (
      <>
        <p>Pela LGPD (art. 18), você pode pedir a qualquer momento:</p>
        <ul>
          <li>confirmação de que tratamos seus dados e acesso a eles;</li>
          <li>correção de dados incompletos ou desatualizados (boa parte você mesmo edita em Minha conta);</li>
          <li>anonimização, bloqueio ou exclusão do que for desnecessário;</li>
          <li>portabilidade e informação sobre com quem compartilhamos;</li>
          <li>exclusão da conta e revogação de consentimentos (por exemplo, sair de um &quot;avise-me&quot;).</li>
        </ul>
        <p>
          É só escrever para <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a> a partir do e-mail da sua conta. Respondemos em até 15 dias.
          Se achar que não resolvemos, você também pode procurar a Autoridade Nacional de Proteção de Dados (ANPD).
        </p>
      </>
    ),
  },
  {
    id: "seguranca",
    title: "Segurança",
    body: (
      <p>
        Todo o site usa conexão criptografada (HTTPS), senhas ficam só em hash, a sessão é um cookie que scripts não conseguem ler, há limite
        de tentativas de login e documentos de pedido (como a nota fiscal) só abrem para o dono do pedido. Nenhum sistema é infalível: se
        acontecer um incidente que possa te afetar, a gente avisa.
      </p>
    ),
  },
  {
    id: "mudancas",
    title: "Mudanças nesta política",
    body: <p>Se mudarmos algo importante, atualizamos a data no topo desta página e avisamos por e-mail quem tem conta.</p>,
  },
];

export default function Page() {
  return (
    <LegalPage
      current="/privacidade"
      title="Privacidade"
      intro={<p>O mínimo de dados para vender e entregar suas peças - e nada de vender isso para ninguém. Aqui está tudo, sem juridiquês.</p>}
      sections={sections}
    />
  );
}
