import styles from './Credits.module.css'

/**
 * De onde vêm os filmes e as notas. O logo e a frase em inglês são exigidos pelos
 * termos do TMDB (https://www.themoviedb.org/api-terms-of-use), com estas palavras;
 * o crédito ao OMDb, pela licença dele (CC BY-NC 4.0).
 */
export function Credits() {
  return (
    <footer className={styles.credits}>
      <a
        className={styles.logo}
        href="https://www.themoviedb.org"
        target="_blank"
        rel="noreferrer"
        title="Abrir o site do TMDB, de onde vêm os filmes e os pôsteres"
      >
        <img src="/tmdb.svg" alt="TMDB" width="92" height="12" />
      </a>
      <p>
        Filmes e pôsteres do TMDB. Notas do IMDb e do Rotten Tomatoes pela{' '}
        <a href="https://www.omdbapi.com" target="_blank" rel="noreferrer">
          OMDb API
        </a>
        , sob a licença CC BY-NC 4.0.
      </p>
      <p lang="en">
        This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.
      </p>
    </footer>
  )
}
