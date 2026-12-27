import type { ValueTransformer } from 'typeorm';

/** O PostgreSQL devolve `numeric` como texto; aqui as notas são números. */
export const numeric: ValueTransformer = {
  to: (value: number | null | undefined) => value,
  from: (value: string | null) => (value === null ? null : Number(value)),
};
