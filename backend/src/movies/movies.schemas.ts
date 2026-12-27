import { z } from 'zod';

export const searchQuerySchema = z.object({
  query: z
    .string({ error: 'Digite o nome do filme' })
    .trim()
    .min(2, 'Digite pelo menos 2 letras do nome do filme')
    .max(100, 'Digite no máximo 100 letras'),
});
export type SearchQuery = z.infer<typeof searchQuerySchema>;

/** Maior `integer` do PostgreSQL. */
const MAX_ID = 2_147_483_647;
const INVALID_MOVIE = 'Filme inválido';

/** Id no TMDB; negativo no catálogo de exemplo. */
export const tmdbId = z
  .int({ error: INVALID_MOVIE })
  .min(-MAX_ID, INVALID_MOVIE)
  .max(MAX_ID, INVALID_MOVIE);

/** O mesmo, vindo do endereço (`/movies/299534`). */
export const tmdbIdParam = z
  .string()
  .regex(/^-?\d+$/, INVALID_MOVIE)
  .transform(Number)
  .pipe(tmdbId);
