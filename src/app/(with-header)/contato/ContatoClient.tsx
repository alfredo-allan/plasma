'use client'

import Image from 'next/image'
import { useCallback, useState } from 'react'
import { Check, Copy, Mail, MapPin } from 'lucide-react'
import { ButtonLink } from '@/components/ButtonLink'
import { SpitIntro } from './SpitIntro'
import s from './contato.module.css'
import t from '../sobre/sobre.module.css'

const EMAIL = 'contato@plasmaftw.com'
// as mesmas coordenadas escritas na placa (clicar nela abre o mapa)
const LAT = -23.6085136
const LNG = -46.5935017
const MAP_URL = `https://www.google.com/maps/search/?api=1&query=${LAT},${LNG}`

// Marketing reverso: em vez de "estamos aqui pra te atender 😊", a Plasma
// avisa que não tem SAC, não tem robô e não tem musiquinha de espera.
const RULES = [
  { title: 'Horário de atendimento', text: 'Quando der. A rua não tem expediente.' },
  { title: 'Prazo de resposta', text: 'Mais sorte que juízo. Mas a gente responde.' },
  { title: 'Reclamar do preço', text: 'Aqui não é preço, é valor. Já tá na página Sobre.' },
  { title: 'Fazer uma visita', text: 'As coordenadas tão na placa. Manda á busca meu mano!' }
]

export function ContatoClient() {
  const [introDone, setIntroDone] = useState(false)
  const [copied, setCopied] = useState(false)
  const finish = useCallback(() => setIntroDone(true), [])

  async function copy() {
    try {
      await navigator.clipboard.writeText(EMAIL)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      /* sem permissão de área de transferência: o e-mail continua visível */
    }
  }

  return (
    <main className={`${t.page} relative min-h-screen overflow-hidden px-6 pb-36 pt-48 text-zinc-200 md:pt-40`}>
      {!introDone && <SpitIntro onDone={finish} />}
      <div className="pointer-events-none absolute inset-0 bg-texture opacity-[0.07] mix-blend-screen" aria-hidden />

      <div className="relative mx-auto max-w-6xl">
        <section className="grid items-center gap-12 md:grid-cols-[1fr,1.1fr]">
          {/* placa: só aparece depois do "cuspe" */}
          <div className="order-first md:order-last">
            {introDone && (
              <a
                href={MAP_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Abrir no mapa a coordenada da placa: ${LAT}, ${LNG}`}
                className={`${s.signLink} group mx-auto flex max-w-[640px] flex-col items-center gap-3 focus-visible:outline-none`}
              >
                <Image
                  src="/contato/placa-localiza-ai-v2.webp"
                  alt={`Placa de madeira: "Localiza aí", com as coordenadas ${LAT}, ${LNG}`}
                  width={1400}
                  height={1258}
                  priority
                  sizes="(min-width: 768px) 600px, 92vw"
                  className={`${s.sign} h-auto w-full`}
                />
                <span className={`${s.signHint} inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.25em] text-[#8cc63f]`}>
                  <MapPin className="size-4" /> Toca na placa · abre no mapa
                </span>
              </a>
            )}
          </div>

          <div className="flex flex-col gap-6">
            <p className="font-mono text-xs uppercase tracking-[0.35em] text-[#8cc63f]">Contato (se tiver coragem)</p>
            <h1 className={`${t.bloodTitle} font-sans uppercase leading-[0.95] ~text-4xl/7xl`}>
              Não tem SAC.
              <br />
              Tem placa.
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-zinc-300">
              Aqui não tem robô te chamando de <em>&quot;querido cliente&quot;</em>, nem musiquinha de espera, nem protocolo de 18 dígitos.
              Tem
              <strong className="text-[#f3ede2]"> um e-mail </strong>e<strong className="text-[#f3ede2]"> uma coordenada</strong>. Se você
              chegou até aqui, já sabe o caminho.
            </p>

            <div className={`${s.emailCard} flex flex-col gap-4 p-6`}>
              <p className="font-mono text-xs uppercase tracking-[0.3em] text-zinc-400">Único canal oficial</p>
              <a
                href={`mailto:${EMAIL}`}
                className={`${t.sick} break-all font-mono text-xl font-medium underline-offset-4 hover:underline md:text-2xl`}>
                {EMAIL}
              </a>
              <div className="flex flex-wrap gap-3">
                <a
                  href={`mailto:${EMAIL}?subject=${encodeURIComponent('Localizei - mais sorte que juízo')}`}
                  className="inline-flex h-12 items-center gap-2 border-2 border-black bg-[#c4140f] px-4 font-bold text-white shadow-[4px_4px_0_0_#000] transition-transform active:translate-x-[2px] active:translate-y-[2px] active:shadow-none">
                  <Mail className="size-5" /> Mandar e-mail
                </a>
                <button
                  type="button"
                  onClick={copy}
                  className="inline-flex h-12 items-center gap-2 border-2 border-white/30 px-4 font-mono text-sm uppercase tracking-wide text-zinc-200 hover:border-white">
                  {copied ? <Check className="size-4 text-[#8cc63f]" /> : <Copy className="size-4" />} {copied ? 'Copiado' : 'Copiar'}
                </button>
              </div>
              <a
                href={MAP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 self-start font-mono text-sm text-[#8cc63f] underline underline-offset-4 hover:text-[#b6e04a]">
                <MapPin className="size-4" /> Abrir a coordenada no mapa - localiza aí
              </a>
            </div>
          </div>
        </section>

        <section className="mt-24">
          <h2 className={`${t.toxicTitle} font-sans uppercase ~text-2xl/3xl`}>Regras do atendimento</h2>
          <div className={`${t.slime} mt-2 max-w-xs`} aria-hidden />
          <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {RULES.map((rule) => (
              <li key={rule.title} className={`${t.card} flex flex-col gap-2 p-5`}>
                <strong className="font-sans uppercase tracking-wide text-[#f3ede2]">{rule.title}</strong>
                <span className="leading-relaxed text-zinc-300">{rule.text}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-24 flex flex-col items-center gap-6 text-center">
          <p className={`${t.bloodTitle} font-sans uppercase ~text-3xl/5xl`}>Mais sorte que juízo.</p>
          <ButtonLink href="/produtos" size="lg" icon="skateboard">
            Ver a loja
          </ButtonLink>
        </section>
      </div>
    </main>
  )
}
