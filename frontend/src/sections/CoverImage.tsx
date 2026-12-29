import { useState } from 'react'
import type { Cover } from '../api/types'

/** A capa no fundo do cartão. É só desenho: se não carregar, fica a cor do cartão. */
export function CoverImage({ cover, className }: { cover: Cover; className: string }) {
  const [broken, setBroken] = useState(false)
  if (broken) return null

  return (
    <img
      className={className}
      src={cover.large}
      srcSet={`${cover.small} 342w, ${cover.large} 780w`}
      sizes="(max-width: 78rem) 33vw, 24rem"
      alt=""
      decoding="async"
      onError={() => setBroken(true)}
    />
  )
}
