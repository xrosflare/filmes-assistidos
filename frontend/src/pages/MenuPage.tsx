import { Link } from 'react-router'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { SECTIONS, SOON, soonHint } from '../sections/sections'
import styles from './MenuPage.module.css'

/** Menu inicial, a primeira tela de quem entra: escolher entre filmes, animes e livros. */
export function MenuPage() {
  useDocumentTitle()

  return (
    <main className={styles.page}>
      <h1 className={styles.title}>O que você viu ou leu?</h1>
      <nav className={styles.menu} aria-label="Seções">
        <ul className={styles.sections}>
          {SECTIONS.map((section) => (
            <li key={section.id} data-section={section.id}>
              {section.path ? (
                <Link to={section.path} className={styles.section}>
                  <span className={styles.name}>{section.name}</span>{' '}
                  <span className={styles.about}>{section.about}</span>
                </Link>
              ) : (
                <button type="button" className={styles.section} title={soonHint(section)} disabled>
                  <span className={styles.name}>{section.name}</span> <span className={styles.about}>{SOON}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      </nav>
    </main>
  )
}
