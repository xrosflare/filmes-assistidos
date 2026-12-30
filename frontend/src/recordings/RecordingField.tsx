import { useEffect, useId, useRef, useState } from 'react'
import { recordingsApi } from '../api/client'
import type { NewRecording, Recording, RecordingKind } from '../api/types'
import { formatDuration } from '../lib/numbers'
import { KINDS } from './kinds'
import { Player } from './Player'
import { recordingBlocker, startRecording, type RecorderHandle } from './recorder'
import styles from './RecordingField.module.css'
import { SoundTrack } from './SoundTrack'

/** Segundos finais em que a luz passa a âmbar. */
const LAST_SECONDS = 10

/** O que muda ao salvar: uma gravação nova, `null` para excluir a salva, ou nada. */
export type RecordingChange = NewRecording | null | undefined

interface RecordingFieldProps {
  kind: RecordingKind
  /** A que já está no servidor. */
  saved: Recording | null
  change: RecordingChange
  onChange: (change: RecordingChange) => void
  /** Avisa quando começa e quando termina de gravar. */
  onActive: (active: boolean) => void
  error?: string
  /** O registro está sendo salvo: os botões esperam, com este motivo. */
  waiting?: string
}

/** A câmera, espelhada: é como a pessoa se vê. O vídeo gravado não sai espelhado. */
function Viewfinder({ stream }: { stream: MediaStream }) {
  const show = (video: HTMLVideoElement | null) => {
    // Só quando muda: repor a mesma imagem a faria piscar.
    if (video && video.srcObject !== stream) video.srcObject = stream
  }
  return <video ref={show} className={styles.viewfinder} autoPlay muted playsInline aria-label="Imagem da câmera" />
}

/** Grava, ouve, regrava e exclui a crítica em áudio ou em vídeo. */
export function RecordingField({ kind, saved, change, onChange, onActive, error, waiting }: RecordingFieldProps) {
  const id = useId()
  const { name, label, Icon, seconds: limit, help, device } = KINDS[kind]
  const [blocker] = useState(() => recordingBlocker(kind))
  const [phase, setPhase] = useState<'idle' | 'asking' | 'recording'>('idle')
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [problem, setProblem] = useState<string | null>(null)
  // Depois do primeiro clique o botão some: o foco segue para o que o substitui.
  const [used, setUsed] = useState(false)
  const recorder = useRef<RecorderHandle | null>(null)

  // Fechou a janela gravando: desliga a câmera e o microfone.
  useEffect(() => () => recorder.current?.cancel(), [])

  // Trocada, descartada ou enviada: o navegador pode esquecer o arquivo.
  const freshUrl = change?.url
  useEffect(() => {
    if (freshUrl) return () => URL.revokeObjectURL(freshUrl)
  }, [freshUrl])

  function end() {
    setPhase('idle')
    setStream(null)
    onActive(false)
  }

  function record() {
    setUsed(true)
    setProblem(null)
    setElapsed(0)
    setPhase('asking')
    onActive(true)
    recorder.current = startRecording(kind, {
      onStart: (started) => {
        setStream(started)
        setPhase('recording')
      },
      onTick: setElapsed,
      onDone: (recording) => {
        end()
        onChange(recording)
      },
      onProblem: (message) => {
        end()
        setProblem(message)
      },
    })
  }

  function cancel() {
    recorder.current?.cancel()
    end()
  }

  const kept = change === undefined ? saved : null
  const current = change ?? kept
  const src = change?.url ?? (kept && recordingsApi.url(kept))
  const left = Math.ceil(limit - elapsed)
  const ending = left <= LAST_SECONDS
  const removed = saved !== null && change === null
  const recordButton = (text: string) => (
    <button
      type="button"
      className={`button button-outline ${styles.action}`}
      title={waiting ?? `${text}: o navegador vai pedir para usar ${device}`}
      disabled={waiting !== undefined}
      autoFocus={used}
      onClick={record}
    >
      <Icon aria-hidden="true" />
      {text}
    </button>
  )

  return (
    <div
      className={styles.field}
      role="group"
      aria-labelledby={`${id}-label`}
      aria-describedby={[error && `${id}-error`, `${id}-help`].filter(Boolean).join(' ')}
      data-field={kind}
    >
      <p className={styles.heading}>
        <span id={`${id}-label`} className={styles.label}>
          {label}
        </span>
        {phase === 'idle' && current && <span className={styles.time}>{formatDuration(current.seconds)}</span>}
      </p>

      {phase === 'asking' && (
        <div className={styles.actions}>
          <p className={styles.asking} role="status">
            <span className={styles.lamp} data-lamp="attention" title="Luz âmbar: esperando a sua permissão" aria-hidden="true" />
            Permita usar {device} na pergunta do navegador.
          </p>
          <button type="button" className="button button-outline" autoFocus onClick={cancel}>
            Cancelar
          </button>
        </div>
      )}

      {phase === 'recording' && stream && (
        <div className={styles.recording}>
          {kind === 'video' ? <Viewfinder stream={stream} /> : <SoundTrack stream={stream} />}
          <div className={styles.actions}>
            <p className={styles.status}>
              <span
                key={ending ? 'ending' : 'on'}
                className={styles.lamp}
                data-lamp={ending ? 'attention' : 'ok'}
                title={ending ? 'Luz âmbar: o tempo está acabando' : 'Luz verde: gravando'}
                aria-hidden="true"
              />
              <span role="status">{ending ? 'Terminando' : 'Gravando'}</span>
              <span className={styles.time} role="timer">
                {formatDuration(elapsed)} de {formatDuration(limit)}
              </span>
            </p>
            <button type="button" className="button button-primary" autoFocus onClick={() => recorder.current?.stop()}>
              Parar gravação
            </button>
            <button
              type="button"
              className="button button-outline"
              title={current ? 'Parar e ficar com a gravação anterior' : 'Parar e jogar fora esta gravação'}
              onClick={cancel}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {phase === 'idle' && (
        <>
          {src && <Player kind={kind} src={src} label={`Sua crítica em ${label.toLowerCase()}`} />}
          {!removed && (current || !blocker) && (
            <div className={styles.actions}>
              {!blocker && recordButton(current ? 'Gravar de novo' : `Gravar ${label.toLowerCase()}`)}
              {current && (
                <button
                  type="button"
                  className={`button button-outline ${styles.action}`}
                  title={waiting ?? (change ? `Jogar fora ${name} que você acabou de gravar` : `Tirar ${name} deste registro`)}
                  disabled={waiting !== undefined}
                  onClick={() => onChange(change ? undefined : null)}
                >
                  {change ? 'Descartar gravação' : `Excluir ${label.toLowerCase()}`}
                </button>
              )}
            </div>
          )}
          {removed && (
            <div className={styles.actions}>
              <p>{label} será excluído quando você salvar o registro.</p>
              <button
                type="button"
                className="button button-outline"
                title={waiting}
                disabled={waiting !== undefined}
                onClick={() => onChange(undefined)}
              >
                Manter {label.toLowerCase()}
              </button>
            </div>
          )}
        </>
      )}

      {(error || problem) && (
        <p id={`${id}-error`} className={styles.error} role={problem ? 'alert' : undefined}>
          {error ?? problem}
        </p>
      )}
      <p id={`${id}-help`} className={styles.hint}>
        {blocker ?? help}
      </p>
    </div>
  )
}
