import { Link, NavLink } from 'react-router'
import { SECTIONS, SOON, soonHint } from './sections'
import styles from './SectionTabs.module.css'

/** Abas do cabeçalho: trocam de seção sem passar pelo menu inicial. */
export function SectionTabs() {
  return (
    <nav className={styles.nav} aria-label="Seções">
      <ul className={styles.tabs}>
        <li>
          <Link to="/" className={styles.tab}>
            Início
          </Link>
        </li>
        {SECTIONS.map((section) => (
          <li key={section.id}>
            {section.path ? (
              // Na aba atual, o NavLink põe aria-current="page", que acende o verde.
              <NavLink to={section.path} className={styles.tab}>
                {section.name}
              </NavLink>
            ) : (
              <button type="button" className={styles.tab} title={soonHint(section)} disabled>
                {section.name} <span className={styles.soon}>{SOON}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
    </nav>
  )
}
