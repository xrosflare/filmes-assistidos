import { z } from 'zod';
import { tmdbId } from '../movies/movies.schemas.js';
import { PLACES, REVIEW_LIMIT } from './viewing.entity.js';

const RATING = 'A nota deve ser de 0 a 10, de meio em meio';
const DAY_MS = 86_400_000;

/** Nenhum filme é mais velho que o cinema. */
export const FIRST_DAY = '1900-01-01';

/**
 * Hoje ou antes. O servidor está em UTC e não sabe o fuso da pessoa, então aceita
 * até o dia seguinte em UTC. O bloqueio exato, pelo relógio dela, é do frontend.
 */
const watchedOn = z.iso
  .date({ error: 'Informe a data em que você assistiu' })
  .refine((date) => date >= FIRST_DAY, 'Confira o ano da data')
  .refine(
    (date) => Date.parse(date) <= Date.now() + DAY_MS,
    'A data ainda não chegou',
  );

const viewingFields = z.object({
  watchedOn,
  place: z.enum(PLACES, { error: 'Escolha onde você assistiu' }),
  platform: z
    .string()
    .trim()
    .max(40, 'O nome da plataforma deve ter no máximo 40 letras')
    .nullish(),
  rating: z
    .number({ error: RATING })
    .min(0, RATING)
    .max(10, RATING)
    .multipleOf(0.5, RATING),
  review: z
    .string()
    .trim()
    .max(REVIEW_LIMIT, `A crítica deve ter no máximo ${REVIEW_LIMIT} letras`)
    .nullish()
    // Só espaços, ou sem o campo: sem crítica.
    .transform((text) => text || null),
});

/** Streaming exige a plataforma; nos outros lugares ela não faz sentido e sai. */
const withPlatform = <T extends z.infer<typeof viewingFields>>(
  data: T,
  ctx: z.RefinementCtx,
): T & { platform: string | null } => {
  if (data.place !== 'streaming') return { ...data, platform: null };
  if (data.platform) return { ...data, platform: data.platform };
  ctx.addIssue({
    code: 'custom',
    path: ['platform'],
    message: 'Escolha a plataforma em que você assistiu',
  });
  return z.NEVER;
};

export const createViewingSchema = viewingFields
  .extend({ tmdbId })
  .transform(withPlatform);
export type CreateViewingDto = z.output<typeof createViewingSchema>;

/** Troca o registro inteiro: lugar e plataforma só fazem sentido juntos. O filme não muda. */
export const replaceViewingSchema = viewingFields.transform(withPlatform);
export type ReplaceViewingDto = z.output<typeof replaceViewingSchema>;
