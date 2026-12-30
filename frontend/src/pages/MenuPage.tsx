import { Link } from 'react-router'
import type { Cover } from '../api/types'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { CoverImage } from '../sections/CoverImage'
import { MenuTitle } from '../sections/MenuTitle'
import { SECTIONS, SOON, soonHint, type Section } from '../sections/sections'
import { useCovers } from '../sections/useCovers'
import { useMenuPhase } from '../sections/useMenuPhase'
import styles from './MenuPage.module.css'

/** Menu inicial, a primeira tela de quem entra: escolher entre filmes, animes e livros. */
export function MenuPage() {
  useDocumentTitle()
  const covers: Partial<Record<Section['id'], Cover | null>> = useCovers()
  const { phase, show, rest } = useMenuPhase()

  return (
    <main className={styles.page}>
      <MenuTitle phase={phase} />
      <nav className={styles.menu} aria-label="Seções">
        {/* Só ao sair dos três o título volta a esperar: no vão entre dois, ele piscaria. */}
        <ul className={styles.sections} onPointerLeave={rest} onBlur={rest}>
          {SECTIONS.map((section) => {
            const cover = covers[section.id] ?? section.cover
            const content = (
              <>
                {cover && <CoverImage key={cover.large} className={styles.cover} cover={cover} />}
                <span className={styles.text}>
                  <span className={styles.name}>{section.name}</span>{' '}
                  <span className={styles.about}>{section.path ? section.about : SOON}</span>
                </span>
              </>
            )
            return (
              // No item, e não no botão: bloqueado, ele não recebe foco nem o `onMouseEnter` do React.
              <li
                key={section.id}
                data-active={phase === section.id || undefined}
                onPointerEnter={() => show(section.id)}
                onFocus={() => show(section.id)}
              >
                {section.path ? (
                  <Link to={section.path} className={styles.section}>
                    {content}
                  </Link>
                ) : (
                  <button type="button" className={styles.section} title={soonHint(section)} disabled>
                    {content}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </nav>
    </main>
  )
}
