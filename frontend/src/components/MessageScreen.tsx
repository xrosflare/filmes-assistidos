import type { ReactNode } from 'react'
import { APP_NAME } from '../lib/appName'
import styles from './MessageScreen.module.css'
import { ThemeToggle } from './ThemeToggle'

interface MessageScreenProps {
  title: string
  /** Luz de status antes do título: verde deu certo, âmbar pede atenção, vermelho deu errado. */
  lamp: 'ok' | 'attention' | 'danger'
  /** O que aconteceu e o que fazer agora. */
  children: ReactNode
}

const LAMP_HINTS = {
  ok: 'Luz verde: deu certo',
  attention: 'Luz âmbar: atenção',
  danger: 'Luz vermelha: algo deu errado',
}

/** Tela de quem está fora do app: a tela de cinema com o nome dele, e um recado. */
export function MessageScreen({ title, lamp, children }: MessageScreenProps) {
  return (
    <div className={styles.page}>
      <div className={styles.theme}>
        <ThemeToggle />
      </div>
      <main className={styles.main}>
        <p className={styles.screen}>{APP_NAME}</p>
        <div className={styles.message}>
          <h1 className={styles.title}>
            <span className={styles.lamp} data-lamp={lamp} title={LAMP_HINTS[lamp]} aria-hidden="true" />
            {title}
          </h1>
          {children}
        </div>
      </main>
    </div>
  )
}
