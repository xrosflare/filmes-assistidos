import { Link } from 'react-router'
import type { Cover } from '../api/types'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { CoverImage } from '../sections/CoverImage'
import { SECTIONS, SOON, soonHint, type Section } from '../sections/sections'
import { useCovers } from '../sections/useCovers'
import styles from './MenuPage.module.css'

/** Menu inicial, a primeira tela de quem entra: escolher entre filmes, animes e livros. */
export function MenuPage() {
  useDocumentTitle()
  const covers: Partial<Record<Section['id'], Cover | null>> = useCovers()

  return (
    <main className={styles.page}>
      <h1 className={styles.title}>O que você viu ou leu?</h1>
      <nav className={styles.menu} aria-label="Seções">
        <ul className={styles.sections}>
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
              <li key={section.id}>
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
