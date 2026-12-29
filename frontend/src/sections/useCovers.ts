import { useEffect, useState } from 'react'
import { coversApi } from '../api/client'
import type { Covers } from '../api/types'

const NONE: Covers = { movies: null, anime: null }

/** As capas do menu. Sem resposta, ficam vazias: são enfeite, e o menu funciona sem elas. */
export function useCovers(): Covers {
  const [covers, setCovers] = useState(NONE)

  useEffect(() => {
    let cancelled = false
    coversApi.get().then(
      (loaded) => {
        if (!cancelled) setCovers(loaded)
      },
      () => {},
    )
    return () => {
      cancelled = true
    }
  }, [])

  return covers
}
