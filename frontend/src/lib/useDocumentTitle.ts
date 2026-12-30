import { useEffect } from 'react'
import { APP_NAME } from './appName'

/** Título da aba do navegador: "Filmes | Minha Coleção", ou só "Minha Coleção". */
export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} | ${APP_NAME}` : APP_NAME
  }, [title])
}
