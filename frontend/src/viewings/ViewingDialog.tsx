import { useEffect, useId, useState, type FormEvent } from 'react'
import { ApiError, moviesApi } from '../api/client'
import type { Movie, MovieSummary, Place, RecordingKind, Viewing } from '../api/types'
import { Dialog } from '../components/Dialog'
import { formatFullDay } from '../lib/calendar'
import { times } from '../lib/text'
import { Poster } from '../movies/Poster'
import { RatingField } from '../movies/RatingField'
import { KIND_ORDER, KINDS } from '../recordings/kinds'
import { RecordingField, type RecordingChange } from '../recordings/RecordingField'
import { useToast } from '../toast/context'
import { PLACES, PLATFORMS } from './places'
import type { SaveRequest } from './useViewings'
import styles from './ViewingDialog.module.css'

/** Os mesmos limites da API (`viewings.schemas.ts`). */
const PLATFORM_LIMIT = 40
const FIRST_DAY = '1900-01-01'
const REVIEW_LIMIT = 5000
/** Perto do fim, a ajuda passa a contar as letras que restam. */
const REVIEW_ALMOST = 500

/** Na ordem da tela: o primeiro com erro recebe o foco. */
const FIELDS = ['place', 'platform', 'rating', 'watchedOn', 'audio', 'video'] as const
type Field = (typeof FIELDS)[number]
type Errors = Partial<Record<Field, string>>

interface ViewingDialogProps {
  movie: MovieSummary
  /** O registro a editar; sem ele, cria um novo. */
  viewing?: Viewing
  today: string
  /** Quantas vezes o filme já foi registrado. */
  watched: number
  onSave: (request: SaveRequest) => Promise<unknown>
  onRemove: (viewing: Viewing) => Promise<void>
  onClose: () => void
}

/** As notas de fora chegam depois: a janela abre na hora, e elas não travam o registro. */
function useMovieDetails(movie: MovieSummary, known?: Movie) {
  const [details, setDetails] = useState<Movie | null>(known ?? null)
  const [failed, setFailed] = useState(false)
  const { tmdbId } = movie
  const missing = !known

  useEffect(() => {
    if (!missing) return
    let cancelled = false
    moviesApi.get(tmdbId).then(
      (value) => {
        if (!cancelled) setDetails(value)
      },
      () => {
        if (!cancelled) setFailed(true)
      },
    )
    return () => {
      cancelled = true
    }
  }, [missing, tmdbId])

  const waiting = failed ? 'error' : 'loading'
  return { details, status: details ? ('ready' as const) : (waiting as 'error' | 'loading') }
}

export function ViewingDialog({
  movie,
  viewing: initial,
  today,
  watched,
  onSave,
  onRemove,
  onClose,
}: ViewingDialogProps) {
  const toast = useToast()
  const id = useId()
  // Um registro novo passa a existir quando é salvo, mesmo que a gravação dele falhe depois.
  const [viewing, setViewing] = useState(initial)
  const { details, status } = useMovieDetails(movie, initial?.movie)
  const typedPlatform = viewing?.platform && !PLATFORMS.includes(viewing.platform) ? viewing.platform : ''

  const [place, setPlace] = useState<Place | null>(viewing?.place ?? null)
  const [platform, setPlatform] = useState<string | null>(typedPlatform ? null : (viewing?.platform ?? null))
  const [other, setOther] = useState(typedPlatform !== '')
  const [otherName, setOtherName] = useState(typedPlatform)
  const [rating, setRating] = useState<number | null>(viewing?.rating ?? null)
  const [watchedOn, setWatchedOn] = useState(viewing?.watchedOn ?? today)
  const [review, setReview] = useState(viewing?.review ?? '')
  const [recordings, setRecordings] = useState<Partial<Record<RecordingKind, RecordingChange>>>({})
  const [recording, setRecording] = useState<RecordingKind | null>(null)

  const [errors, setErrors] = useState<Errors>({})
  const [failureText, setFailureText] = useState<string | null>(null)
  const [busy, setBusy] = useState<'saving' | 'removing' | null>(null)
  const [confirming, setConfirming] = useState<'remove' | 'leave' | null>(null)

  const chosenPlatform = other ? otherName.trim() : platform
  const hint = (text: string) =>
    busy ? `Espere: o registro está sendo ${busy === 'saving' ? 'salvo' : 'excluído'}` : text
  /** Texto e gravações dão trabalho: fechar sem salvar pergunta antes. */
  const unsavedReview =
    review.trim() !== (viewing?.review ?? '') || recording !== null || KIND_ORDER.some((kind) => recordings[kind])
  const clearError = (field: Field) => setErrors((current) => ({ ...current, [field]: undefined }))
  /** Liga o campo ao erro e à ajuda dele, nessa ordem. */
  const describedBy = (field: Field, help = false) =>
    [errors[field] && `${id}-${field}-error`, help && `${id}-${field}-help`].filter(Boolean).join(' ') || undefined

  function validate(): Errors {
    const found: Errors = {}
    if (!place) found.place = 'Escolha onde você assistiu.'
    if (place === 'streaming' && !chosenPlatform) {
      found.platform = other ? 'Digite o nome da plataforma.' : 'Escolha a plataforma em que você assistiu.'
    }
    if (rating === null) found.rating = 'Dê a sua nota para o filme.'
    if (!watchedOn) found.watchedOn = 'Informe a data em que você assistiu.'
    else if (watchedOn > today) found.watchedOn = 'Essa data ainda não chegou.'
    else if (watchedOn < FIRST_DAY) found.watchedOn = 'Confira o ano da data.'
    if (recording) found[recording] = 'Pare a gravação antes de salvar.'
    return found
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault()
    const form = event.currentTarget
    const found = validate()
    setErrors(found)
    setFailureText(null)
    const messages = Object.values(found)
    if (messages.length > 0 || !place || rating === null) {
      toast.error('Falta completar o registro.', { description: messages.join(' ') })
      const first = FIELDS.find((field) => found[field])
      form.querySelector<HTMLElement>(`[data-field="${first}"] :is(input, button)`)?.focus()
      return
    }
    setBusy('saving')
    let stored = false
    try {
      await onSave({
        movie,
        input: {
          watchedOn,
          place,
          platform: place === 'streaming' ? chosenPlatform : null,
          rating,
          review: review.trim() || null,
        },
        recordings,
        id: viewing?.id,
        onSaved: (saved, kind) => {
          stored = true
          setViewing(saved)
          if (kind) setRecordings((current) => ({ ...current, [kind]: undefined }))
        },
      })
      close()
    } catch (reason) {
      const message = reason instanceof ApiError ? reason.message : 'Tente de novo.'
      setFailureText(stored ? `O registro foi salvo, mas a gravação não. ${message}` : message)
      setBusy(null)
    }
  }

  async function handleRemove(target: Viewing, close: () => void) {
    setBusy('removing')
    try {
      await onRemove(target)
      close()
    } catch {
      // O aviso vermelho já explicou; o registro continua aqui.
      setBusy(null)
    }
  }

  const errorOf = (field: Field) =>
    errors[field] && (
      <p id={`${id}-${field}-error`} className={styles.error}>
        {errors[field]}
      </p>
    )

  /** Por que os botões de gravar esperam, se esperam. */
  function waitingFor(kind: RecordingKind): string | undefined {
    if (busy) return hint('')
    return recording && recording !== kind ? `Termine de gravar ${KINDS[recording].name} primeiro` : undefined
  }

  /** Segura a janela se a crítica se perderia. Salvando, ela segue sozinha até o fim. */
  function holdClose(): boolean {
    if (busy || !unsavedReview) return false
    setConfirming('leave')
    return true
  }

  return (
    <Dialog title={movie.title} onClose={onClose} holdClose={holdClose}>
      {(close) => (
        <form className={styles.form} noValidate onSubmit={(event) => void handleSubmit(event, close)}>
          <div className={styles.body}>
            <div className={styles.movie}>
              <Poster movie={movie} />
              <div>
                <p>{movie.year ? `Filme de ${movie.year}` : 'Sem data de estreia'}</p>
                {movie.originalTitle && <p>Título original: {movie.originalTitle}</p>}
                {/* Ao editar, o próprio registro já é uma das vezes. */}
                {watched > (viewing ? 1 : 0) && (
                  <p className={styles.watched}>Você já registrou este filme {times(watched)}</p>
                )}
              </div>
            </div>

            <fieldset className={styles.field} data-field="place" aria-describedby={describedBy('place')}>
              <legend>Onde você assistiu?</legend>
              <div className={styles.places}>
                {PLACES.map(({ place: option, label, Icon }, index) => (
                  <label key={option} className={styles.option} title={label}>
                    <input
                      type="radio"
                      className="visually-hidden"
                      name={`${id}-place`}
                      checked={place === option}
                      data-autofocus={index === 0 ? '' : undefined}
                      onChange={() => {
                        setPlace(option)
                        clearError('place')
                      }}
                    />
                    <Icon aria-hidden="true" />
                    {label}
                  </label>
                ))}
              </div>
              {errorOf('place')}
            </fieldset>

            {place === 'streaming' && (
              <fieldset className={styles.field} data-field="platform" aria-describedby={describedBy('platform')}>
                <legend>Em qual plataforma?</legend>
                <div className={styles.platforms}>
                  {PLATFORMS.map((option) => (
                    <label key={option} className={styles.option}>
                      <input
                        type="radio"
                        className="visually-hidden"
                        name={`${id}-platform`}
                        checked={!other && platform === option}
                        onChange={() => {
                          setPlatform(option)
                          setOther(false)
                          clearError('platform')
                        }}
                      />
                      {option}
                    </label>
                  ))}
                  <label className={styles.option}>
                    <input
                      type="radio"
                      className="visually-hidden"
                      name={`${id}-platform`}
                      checked={other}
                      onChange={() => {
                        setOther(true)
                        clearError('platform')
                      }}
                    />
                    Outra
                  </label>
                </div>
                {other && (
                  <div className={styles.field}>
                    <label htmlFor={`${id}-other`}>Nome da plataforma</label>
                    <input
                      id={`${id}-other`}
                      className={styles.input}
                      value={otherName}
                      maxLength={PLATFORM_LIMIT}
                      autoComplete="off"
                      aria-invalid={errors.platform !== undefined}
                      aria-describedby={describedBy('platform', true)}
                      onChange={(event) => {
                        setOtherName(event.target.value)
                        clearError('platform')
                      }}
                    />
                  </div>
                )}
                {errorOf('platform')}
                {other && (
                  <p id={`${id}-platform-help`} className={styles.hint}>
                    Até {PLATFORM_LIMIT} letras, com os espaços.
                  </p>
                )}
              </fieldset>
            )}

            <div data-field="rating">
              <RatingField
                value={rating}
                scores={details}
                status={status}
                error={errors.rating}
                onChange={(value) => {
                  setRating(value)
                  clearError('rating')
                }}
              />
            </div>

            <div className={styles.field} data-field="watchedOn">
              <label htmlFor={`${id}-date`}>Quando você assistiu?</label>
              <input
                id={`${id}-date`}
                className={`${styles.input} ${styles.date}`}
                type="date"
                value={watchedOn}
                min={FIRST_DAY}
                max={today}
                aria-invalid={errors.watchedOn !== undefined}
                aria-describedby={describedBy('watchedOn', true)}
                onChange={(event) => {
                  setWatchedOn(event.target.value)
                  clearError('watchedOn')
                }}
              />
              {errorOf('watchedOn')}
              <p id={`${id}-watchedOn-help`} className={styles.hint}>
                {viewing ? 'O dia em que você viu o filme.' : 'Já vem com hoje. Troque se foi em outro dia.'}
              </p>
            </div>

            <fieldset className={`${styles.field} ${styles.review}`} aria-describedby={`${id}-opinion-help`}>
              <legend>O que eu achei:</legend>
              <p id={`${id}-opinion-help`} className={styles.hint}>
                Escreva, grave um áudio ou um vídeo, se quiser. Só você vê.
              </p>
              <div className={styles.field}>
                <label htmlFor={`${id}-review`}>Texto</label>
                <textarea
                  id={`${id}-review`}
                  className={`${styles.input} ${styles.text}`}
                  rows={4}
                  value={review}
                  maxLength={REVIEW_LIMIT}
                  aria-describedby={`${id}-review-help`}
                  onChange={(event) => setReview(event.target.value)}
                />
                <p id={`${id}-review-help`} className={styles.hint}>
                  {review.length > REVIEW_LIMIT - REVIEW_ALMOST
                    ? `Restam ${REVIEW_LIMIT - review.length} letras.`
                    : `Até ${REVIEW_LIMIT.toLocaleString('pt-BR')} letras.`}
                </p>
              </div>
              {KIND_ORDER.map((kind) => (
                <RecordingField
                  key={kind}
                  kind={kind}
                  saved={viewing?.[kind] ?? null}
                  change={recordings[kind]}
                  onChange={(change) => setRecordings((current) => ({ ...current, [kind]: change }))}
                  onActive={(active) => {
                    setRecording(active ? kind : null)
                    clearError(kind)
                  }}
                  error={errors[kind]}
                  waiting={waitingFor(kind)}
                />
              ))}
            </fieldset>

            {failureText && (
              <p className={styles.error} role="alert">
                {failureText}
              </p>
            )}
          </div>

          {confirming === 'leave' ? (
            // A `key` faz deste um rodapé novo: reaproveitado, o foco não viria para cá.
            <div key="leave" className={styles.footer} role="group" aria-label="Confirmar saída sem salvar">
              <p className={styles.confirm} role="alert">
                Fechar sem salvar? A crítica que você fez agora se perde.
              </p>
              <button
                type="button"
                className="button button-outline"
                title="Voltar ao registro, com tudo como está"
                autoFocus
                onClick={() => setConfirming(null)}
              >
                Continuar aqui
              </button>
              <button
                type="button"
                className="button button-danger"
                title="Fechar a janela e perder o que não foi salvo"
                onClick={close}
              >
                Fechar sem salvar
              </button>
            </div>
          ) : confirming === 'remove' && viewing ? (
            <div className={styles.footer} role="group" aria-label="Confirmar exclusão">
              <p className={styles.confirm}>
                Excluir o registro de {formatFullDay(viewing.watchedOn)}? A nota e a crítica somem, sem volta.
              </p>
              <button
                type="button"
                className="button button-outline"
                title={hint('Voltar sem excluir nada')}
                disabled={busy !== null}
                onClick={() => setConfirming(null)}
              >
                Manter registro
              </button>
              <button
                type="button"
                className="button button-danger"
                title={hint('Apagar este registro para sempre')}
                disabled={busy !== null}
                onClick={() => void handleRemove(viewing, close)}
              >
                {busy === 'removing' ? 'Excluindo…' : 'Excluir de vez'}
              </button>
            </div>
          ) : (
            <div className={styles.footer}>
              {viewing && (
                <button
                  type="button"
                  className={`button button-danger ${styles.remove}`}
                  title={hint('Excluir este registro. Antes de apagar, pede confirmação')}
                  disabled={busy !== null}
                  onClick={() => setConfirming('remove')}
                >
                  Excluir registro
                </button>
              )}
              <button
                type="submit"
                className="button button-primary"
                title={hint(viewing ? 'Salvar as mudanças' : 'Salvar o filme na sua lista')}
                disabled={busy !== null}
              >
                {busy === 'saving' ? 'Salvando…' : 'Salvar registro'}
              </button>
            </div>
          )}
        </form>
      )}
    </Dialog>
  )
}
