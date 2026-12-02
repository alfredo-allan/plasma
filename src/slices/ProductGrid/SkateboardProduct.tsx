import { ButtonLink } from '@/components/ButtonLink'
import { HorizontalLine, VerticalLine } from '@/components/Line'
import clsx from 'clsx'
import { Scribble } from './Scribble'
import Image from 'next/image'
import type { HomeCategory } from '@/lib/shop/home'
import { InterestBadge } from '@/components/shop/InterestBadge'

// Cor do rabisco atrás da foto (mesma cor da marca em todas, pra reforçar identidade)
const SCRIBBLE_COLOR = '#DD3726'

const VERTICAL_LINE_CLASSES = 'absolute top-0 h-full stroke-2 text-stone-300 transition-colors group-hover:text-stone-400'

const HORIZONTAL_LINE_CLASSES = '-mx-8 stroke-2 text-stone-300 transition-colors group-hover:text-stone-400'

type Props = {
  /** Vem do painel (aba Home) - ver `getHomeCategories` */
  category: HomeCategory
}

export function SkateboardProduct({ category }: Props) {
  return (
    <div className="group relative mx-auto w-full max-w-md px-8 pt-6 sm:max-w-lg">
      <VerticalLine className={clsx(VERTICAL_LINE_CLASSES, 'left-4')} />
      <VerticalLine className={clsx(VERTICAL_LINE_CLASSES, 'right-4')} />
      <HorizontalLine className={HORIZONTAL_LINE_CLASSES} />

      {category.badge && (
        <InterestBadge label={category.badge} size="md" className="absolute left-6 top-9 z-10" />
      )}

      <div className="-mb-1 overflow-hidden py-6">
        <Scribble className="absolute inset-0 h-full w-full" color={SCRIBBLE_COLOR} />
        <Image
          alt={category.label}
          src={category.image}
          width={400}
          height={400}
          className="mx-auto w-[76%] origin-top transform-gpu transition-transform duration-500 ease-in-out group-hover:scale-125"
        />
      </div>

      <HorizontalLine className={HORIZONTAL_LINE_CLASSES} />

      <h3 className="mt-3 text-center font-sans leading-tight ~text-xl/2xl">{category.label}</h3>
      {category.description && (
        <p className="mx-auto mb-3 mt-1 max-w-xs text-center text-sm leading-snug text-zinc-600">{category.description}</p>
      )}
      {!category.description && !category.badge && <div className="mb-3" />}
      {category.badge && (
        <p className="mx-auto mb-3 mt-1 max-w-xs text-center text-sm font-bold text-brand-plasma">
          Pré-lançamento · demonstre seu interesse
        </p>
      )}

      <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100">
        <ButtonLink href={category.href} aria-label={category.badge ? `${category.label}: tenho interesse` : `Ver categoria ${category.label}`}>
          {category.badge ? 'Tenho interesse' : 'Ver categoria'}
        </ButtonLink>
      </div>
    </div>
  )
}
