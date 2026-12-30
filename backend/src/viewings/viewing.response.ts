import {
  toMovieResponse,
  type MovieResponse,
} from '../movies/movie.response.js';
import {
  recordingOf,
  type RecordingResponse,
} from '../recordings/recording.response.js';
import type { Place, Viewing } from './viewing.entity.js';

export interface ViewingResponse {
  id: string;
  /** `AAAA-MM-DD` */
  watchedOn: string;
  place: Place;
  platform: string | null;
  /** Nota da pessoa, 0 a 10. */
  rating: number;
  /** Crítica escrita. */
  review: string | null;
  /** Crítica em áudio e em vídeo. */
  audio: RecordingResponse | null;
  video: RecordingResponse | null;
  /** Desempata dois registros do mesmo dia. */
  createdAt: string;
  movie: MovieResponse;
}

export function toViewingResponse(viewing: Viewing): ViewingResponse {
  const { id, watchedOn, place, platform, rating, review } = viewing;
  return {
    id,
    watchedOn,
    place,
    platform,
    rating,
    review,
    audio: recordingOf(viewing.recordings, 'audio'),
    video: recordingOf(viewing.recordings, 'video'),
    createdAt: viewing.createdAt.toISOString(),
    movie: toMovieResponse(viewing.movie),
  };
}
