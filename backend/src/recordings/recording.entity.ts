import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
  type Relation,
} from 'typeorm';
import { Viewing } from '../viewings/viewing.entity.js';

export const RECORDING_KINDS = ['audio', 'video'] as const;
export type RecordingKind = (typeof RECORDING_KINDS)[number];

/**
 * A crítica gravada de um registro: no máximo um áudio e um vídeo. Aqui ficam só os
 * dados; o arquivo está no `MediaStore`, com o `id` como nome. Regravar troca o `id`.
 */
@Entity({ name: 'recordings' })
@Unique('uq_recordings_viewing_id_kind', ['viewingId', 'kind'])
@Check('ck_recordings_kind', `"kind" IN ('audio', 'video')`)
export class Recording {
  @PrimaryColumn('uuid')
  id: string;

  @Column({ name: 'viewing_id', type: 'uuid' })
  viewingId: string;

  @ManyToOne(() => Viewing, (viewing) => viewing.recordings, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'viewing_id' })
  viewing: Relation<Viewing>;

  @Column({ type: 'varchar', length: 8 })
  kind: RecordingKind;

  @Column({ name: 'mime_type', type: 'varchar', length: 32 })
  mimeType: string;

  /** Duração que o navegador mediu ao gravar. */
  @Column({ type: 'smallint' })
  seconds: number;

  /** Tamanho do arquivo, em bytes. */
  @Column({ type: 'integer' })
  size: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
