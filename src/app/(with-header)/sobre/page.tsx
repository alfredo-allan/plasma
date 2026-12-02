import Image from 'next/image'
import { ButtonLink } from '@/components/ButtonLink'
import s from './sobre.module.css'

export const metadata = {
  title: 'Sobre | Plasma - Mais sorte que juízo',
  description:
    'Plasma Footwear: ícone do skate e do streetwear brasileiro dos anos 2000, de volta a partir da favela - patrimônio cultural que não se curva à moda.'
}

const SECTIONS = [
  {
    title: 'Origens e Legado',
    items: [
      {
        label: 'Ascensão nacional',
        text: 'Nascida no auge da expansão do skate no Brasil, a marca ganhou tração rápida no início dos anos 2000, marcando presença constante em campeonatos, feiras do setor e revistas especializadas.'
      },
      {
        label: 'Culto retrô',
        text: 'Com a mudança de tendência para tênis mais finos na década seguinte, a produção regular foi interrompida - transformando pares clássicos (911, Sonda, Toon, XP e Recicle) em relíquias disputadas por colecionadores.'
      }
    ]
  },
  {
    title: 'Estética e Propósito',
    items: [
      {
        label: 'Design robusto (Y2K)',
        text: 'Silhuetas volumosas, línguas acolchoadas, cadarços largos, recortes em camurça e solados de alta absorção de impacto, pensados para aguentar o desgaste da lixa.'
      },
      {
        label: 'Acesso sem perder atitude',
        text: 'Entregava o mesmo visual agressivo e a durabilidade dos tênis importados da época, mas com fabricação nacional e identidade própria - complementada por camisetas oversized, bermudas largas e adesivos que viraram febre nas ruas.'
      }
    ]
  },
  {
    title: 'Público-Alvo',
    items: [
      { label: 'Skatistas de rua', text: 'Praticantes que exigiam resistência real e amortecimento para manobras de impacto.' },
      {
        label: 'Cultura urbana e nostálgicos',
        text: 'Jovens ligados ao rap, hardcore, punk e streetwear dos anos 2000, além da nova geração que resgata a estética Y2K autêntica.'
      }
    ]
  }
]

/** Asterisco Plasma pingando - marcador das listas */
function Bullet() {
  return (
    <svg viewBox="0 0 24 30" aria-hidden className="mt-1 h-5 w-4 shrink-0">
      <g fill="#c4140f">
        <path d="M10 0h4v8l6-4 2 3.5-7 3.5 7 3.5-2 3.5-6-4v8h-4v-8l-6 4-2-3.5 7-3.5-7-3.5 2-3.5 6 4z" />
        <path d="M11 20h2v6a1.5 1.5 0 0 1-2 0z" />
      </g>
    </svg>
  )
}

export default function SobrePage() {
  return (
    <main className={`${s.page} relative overflow-hidden px-6 pb-36 pt-48 text-zinc-200 md:pt-40`}>
      <div className={s.flash} aria-hidden />
      <div className="pointer-events-none absolute inset-0 bg-texture opacity-[0.07] mix-blend-screen" aria-hidden />

      <div className="relative mx-auto max-w-6xl">
        {/* ---------- topo: título sangrando + mascote ---------- */}
        <section className="grid items-center gap-10 md:grid-cols-[1.1fr,1fr]">
          <div className="flex flex-col gap-6">
            <p className="font-mono text-xs uppercase tracking-[0.35em] text-[#8cc63f]">Sobre a Plasma Footwear</p>
            <div className="relative">
              <h1 className={`${s.bloodTitle} font-sans uppercase leading-[0.95] ~text-5xl/8xl`}>
                Mais sorte
                <br />
                que juízo.
              </h1>
              <svg
                className={`${s.drips} pointer-events-none absolute -bottom-10 left-0 h-12 w-full max-w-md`}
                viewBox="0 0 400 50"
                preserveAspectRatio="none"
                aria-hidden>
                <path d="M18 0h10v28a5 5 0 0 1-10 0z" fill="#c4140f" />
                <path d="M92 0h7v40a3.5 3.5 0 0 1-7 0z" fill="#9e0f0b" />
                <path d="M170 0h12v20a6 6 0 0 1-12 0z" fill="#c4140f" />
                <path d="M255 0h6v46a3 3 0 0 1-6 0z" fill="#9e0f0b" />
                <path d="M330 0h9v30a4.5 4.5 0 0 1-9 0z" fill="#c4140f" />
              </svg>
            </div>
            <p className="mt-8 max-w-xl text-lg leading-relaxed text-zinc-300">
              A Plasma Footwear foi uma das marcas brasileiras mais emblemáticas da cena de skate e streetwear entre o final dos anos 1990 e
              meados dos anos 2000, deixando uma marca profunda na memória visual e cultural de quem viveu essa época.
            </p>
          </div>

          <div className="relative order-first mx-auto w-full max-w-[320px] md:order-none md:max-w-[520px]">
            <Image
              src="/sobre/plasma-revolta.webp"
              alt="Mascote da Plasma: o asterisco vermelho com cara de monstro, cercado de vírus"
              width={1024}
              height={1024}
              priority
              sizes="(min-width: 768px) 520px, 90vw"
              className={`${s.monster} h-auto w-full`}
            />
          </div>
        </section>

        {/* ---------- história ---------- */}
        <div className="mt-24 grid gap-8 md:grid-cols-3">
          {SECTIONS.map((section) => (
            <section key={section.title} className={`${s.card} flex flex-col gap-5 p-6`}>
              <div>
                <h2 className={`${s.toxicTitle} font-sans uppercase ~text-xl/2xl`}>{section.title}</h2>
                <div className={`${s.slime} mt-2`} aria-hidden />
              </div>
              <ul className="flex flex-col gap-5">
                {section.items.map((item) => (
                  <li key={item.label} className="flex gap-3 leading-relaxed">
                    <Bullet />
                    <p>
                      <strong className="font-sans uppercase tracking-wide text-[#f3ede2]">{item.label}:</strong>{' '}
                      <span className="text-zinc-300">{item.text}</span>
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        {/* ---------- retomada + manifesto ---------- */}
        <section className="mt-24 grid gap-10 md:grid-cols-[1fr,1.2fr] md:items-start">
          <div className="flex flex-col gap-5">
            <h2 className={`${s.bloodTitle} font-sans uppercase leading-tight ~text-3xl/5xl`}>
              A retomada:
              <br />
            </h2>
            <p className="text-lg leading-relaxed text-zinc-300">
              Hoje, a Plasma Footwear vive um projeto de reestruturação e ascensão com sede em uma das maiores favelas de São Paulo. Longe
              de fórmulas comerciais genéricas, a nova fase nasce sob o lema{' '}
              <strong className={s.sick}>&quot;Mais sorte que juízo&quot;</strong> e resgata a marca como um{' '}
              <strong className="text-[#f3ede2]">patrimônio cultural brasileiro</strong> que não se curva às regras descartáveis do mercado.
            </p>
          </div>

          <figure className={`${s.manifesto} relative p-7 md:p-10`}>
            <span className="absolute -top-8 left-4 font-sans text-8xl leading-none text-[#c4140f]" aria-hidden>
              &ldquo;
            </span>
            <blockquote className="flex flex-col gap-4 font-mono text-base leading-relaxed text-zinc-200 md:text-lg">
              <p>
                Eu vivi e vi, e continuo vivendo sem seguir a moda. O conceito é conservar o que é bom, focando na força e identidade
                própria da marca.
              </p>
              <p>
                Não bebo, não uso droga, só fumo tabaco - mas mesmo assim esse vício não faz eu agir como uma puta  que se vende por qualquer preço, que se
                ajusta e cede ao sistema podre e sua moda.
              </p>
              <p className="font-sans text-2xl uppercase md:text-3xl">
                <span className={s.sick}>Aqui não é preço, é &quot;valor&quot;.</span>
              </p>
              <p>
                Infelizmente se prostituíram com essa marca, vendendo ela e deixando os viajantes forasteiros tomar de conta de um
                patrimônio do Brasil.
              </p>
            </blockquote>
            <figcaption className="mt-6 font-mono text-xs uppercase tracking-[0.3em] text-[#8cc63f]">- Manifesto Plasma</figcaption>
          </figure>
        </section>

        {/* ---------- chamada ---------- */}
        <section className="mt-24 flex flex-col items-center gap-6 text-center">
          <p className={`${s.bloodTitle} font-sans uppercase ~text-3xl/5xl`}>Mais sorte que juízo.</p>
          <ButtonLink href="/produtos" size="lg" icon="skateboard">
            Ver a loja
          </ButtonLink>
        </section>
      </div>
    </main>
  )
}
