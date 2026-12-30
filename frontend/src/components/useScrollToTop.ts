import { useLayoutEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router'

/**
 * Página aberta por um link começa do alto: sem recarregar, o navegador manteria a
 * rolagem da anterior. No Voltar e no Avançar, quem cuida da rolagem é ele.
 */
export function useScrollToTop() {
  const { pathname } = useLocation()
  const navigation = useNavigationType()

  // Antes de pintar: depois, a página nova apareceria rolada e daria um salto.
  useLayoutEffect(() => {
    if (navigation === 'PUSH') window.scrollTo(0, 0)
  }, [pathname, navigation])
}
