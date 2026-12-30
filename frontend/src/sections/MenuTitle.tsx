import { SECTIONS } from './sections'
import styles from './MenuTitle.module.css'
import type { MenuPhase } from './useMenuPhase'

const WHOLE = 'viu ou leu?'
/** Folhas que viram em cima da palavra, em Livros. */
const LEAVES = [0, 1, 2]

/**
 * "O que você…", que se completa conforme a seção, com um efeito de cada meio: o cinema
 * abre o quadro, a animação desenha letra por letra e o livro vira as folhas. Quem ouve a
 * tela recebe sempre a pergunta inteira.
 */
export function MenuTitle({ phase }: { phase: MenuPhase }) {
  const section = SECTIONS.find(({ id }) => id === phase)
  const word = section?.question ?? (phase === 'all' ? WHOLE : null)

  return (
    <h1 className={styles.title} aria-label={`O que você ${WHOLE}`}>
      <span aria-hidden="true">
        O que <span className={styles.you}>você{!word && <span className={styles.dots}>…</span>}</span>{' '}
        <span className={styles.slot}>
          {word && (
            <span className={styles.word} data-effect={section?.id}>
              {phase === 'anime'
                ? [...word].map((letter, index) => (
                    <span key={index} className={styles.letter} style={{ animationDelay: `${index * 45}ms` }}>
                      {letter}
                    </span>
                  ))
                : word}
              {phase === 'books' &&
                LEAVES.map((leaf) => (
                  <span
                    key={leaf}
                    className={styles.leaf}
                    // Todas na frente da palavra, e a primeira a virar por cima.
                    style={{ animationDelay: `${120 + leaf * 190}ms`, zIndex: LEAVES.length - leaf }}
                  />
                ))}
            </span>
          )}
        </span>
      </span>
    </h1>
  )
}
