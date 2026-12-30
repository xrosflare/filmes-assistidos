import type { Recording, RecordingKind } from './recording.entity.js';

export interface RecordingResponse {
  /** O endereço do arquivo é `/recordings/:id`. */
  id: string;
  seconds: number;
}

export const toRecordingResponse = ({
  id,
  seconds,
}: Recording): RecordingResponse => ({ id, seconds });

/** A gravação de um tipo, ou `null` se o registro não tem. */
export function recordingOf(
  recordings: Recording[] | undefined,
  kind: RecordingKind,
): RecordingResponse | null {
  const found = recordings?.find((recording) => recording.kind === kind);
  return found ? toRecordingResponse(found) : null;
}
