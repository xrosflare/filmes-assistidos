import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  type Relation,
} from 'typeorm';
import { numeric } from '../database/numeric.js';
import { Movie } from '../movies/movie.entity.js';
import { Recording } from '../recordings/recording.entity.js';
import { User } from '../users/user.entity.js';

export const VIEWING_NOT_FOUND = 'Registro não encontrado';

/** Letras da crítica escrita. O mesmo limite do frontend. */
export const REVIEW_LIMIT = 5000;

/** Onde a pessoa assistiu. Só `streaming` tem plataforma. */
export const PLACES = ['cinema', 'streaming', 'tv', 'other'] as const;
export type Place = (typeof PLACES)[number];

/**
 * Uma vez que a pessoa viu um filme. Ver de novo é outro registro, com a própria
 * data, o lugar e a nota: por isso não há chave única de pessoa e filme.
 */
@Entity({ name: 'viewings' })
@Index('idx_viewings_user_id_watched_on', ['userId', 'watchedOn'])
@Index('idx_viewings_movie_id', ['movieId'])
@Check(
  'ck_viewings_rating',
  '"rating" BETWEEN 0 AND 10 AND "rating" * 2 = trunc("rating" * 2)',
)
@Check(
  'ck_viewings_platform',
  `("place" = 'streaming') = ("platform" IS NOT NULL)`,
)
export class Viewing {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'movie_id', type: 'integer' })
  movieId: number;

  @ManyToOne(() => Movie, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'movie_id' })
  movie: Movie;

  /** Dia no calendário da pessoa (`AAAA-MM-DD`), sem hora nem fuso. */
  @Column({ name: 'watched_on', type: 'date' })
  watchedOn: string;

  @Column({ type: 'varchar', length: 16 })
  place: Place;

  @Column({ type: 'varchar', length: 40, nullable: true })
  platform: string | null;

  /** Nota da pessoa: 0 a 10, de meio em meio. */
  @Column({ type: 'numeric', precision: 3, scale: 1, transformer: numeric })
  rating: number;

  /** A crítica escrita. A gravada está em `recordings`. */
  @Column({ type: 'varchar', length: REVIEW_LIMIT, nullable: true })
  review: string | null;

  @OneToMany(() => Recording, (recording) => recording.viewing)
  recordings: Relation<Recording[]>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
