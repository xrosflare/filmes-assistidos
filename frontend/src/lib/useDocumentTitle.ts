import { useEffect } from 'react'

/** Título da aba do navegador: "Usuários | Filmes Assistidos", ou só "Filmes Assistidos". */
export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} | Filmes Assistidos` : 'Filmes Assistidos'
  }, [title])
}
