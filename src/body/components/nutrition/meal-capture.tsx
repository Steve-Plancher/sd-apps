import { Camera, ImagePlus, Pencil, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { getToken as getSessionToken } from '@/body/cloud'
import { AI_WAKE_MS, AiError, estimateMeal, type GetToken } from '@/body/lib/ai'
import { emptyFood } from '@/body/lib/nutrition'
import { prepareMealPhoto } from '@/body/lib/photo'
import type { Meal } from '@/body/types'
import type { DayKey } from '@/lib/dates'
import { TEXT_LIMIT } from '../../../../supabase/functions/body-ai/checks'
import { actionClass, cardClass, fieldClass, primaryClass } from './styles'

export type MealDraft = Pick<Meal, 'name' | 'items' | 'source'>

type Props = {
  logDay: () => DayKey
  onReview: (draft: MealDraft, date: DayKey) => void
  onNotice: (notice: string) => void
  onOffline: () => void
}

export function ConnectedMealCapture(props: Props) {
  return <MealCapture {...props} getToken={getSessionToken} />
}

export function MealCapture({ logDay, onReview, onNotice, onOffline, getToken }: Props & { getToken?: GetToken }) {
  const [description, setDescription] = useState('')
  const [photo, setPhoto] = useState<string | null>(null)
  const [choosingPhoto, setChoosingPhoto] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [requestStatus, setRequestStatus] = useState('')
  const [photoError, setPhotoError] = useState('')
  const request = useRef<AbortController | null>(null)
  const photoVersion = useRef(0)
  const library = useRef<HTMLInputElement>(null)
  const camera = useRef<HTMLInputElement>(null)

  useEffect(() => () => {
    request.current?.abort()
    photoVersion.current++
  }, [])

  async function selectPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return

    const version = ++photoVersion.current
    setChoosingPhoto(false)
    setPreparing(true)
    setPhoto(null)
    setPhotoError('')
    try {
      const image = await prepareMealPhoto(file)
      if (photoVersion.current === version) setPhoto(image)
    } catch {
      if (photoVersion.current === version) setPhotoError('This photo couldn’t be opened. Try another photo or enter the meal by hand.')
    } finally {
      if (photoVersion.current === version) setPreparing(false)
    }
  }

  function manual(text: string, date = logDay()) {
    photoVersion.current++
    setPreparing(false)
    setPhoto(null)
    setPhotoError('')
    setChoosingPhoto(false)
    onReview({ source: 'manual', name: text, items: [emptyFood()] }, date)
  }

  async function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (request.current) return

    const text = description.trim()
    const date = logDay()
    onNotice('')
    if (!getToken) {
      onOffline()
      manual(text, date)
      return
    }

    if (preparing || (!text && !photo)) return
    const controller = new AbortController()
    request.current = controller
    const attached = photo
    setPhoto(null)
    setChoosingPhoto(false)
    setRequestStatus('Estimating your meal…')
    const timer = window.setTimeout(() => setRequestStatus('Waking up the AI…'), AI_WAKE_MS)
    const stopTimer = () => window.clearTimeout(timer)
    controller.signal.addEventListener('abort', stopTimer, { once: true })

    try {
      const items = await estimateMeal({ text, photo: attached }, getToken, controller.signal)
      if (!controller.signal.aborted) onReview({ source: 'ai', name: text, items }, date)
    } catch (error) {
      if (!controller.signal.aborted) {
        onNotice(error instanceof AiError ? error.message : 'The meal estimate didn’t come through.')
        manual(text, date)
      }
    } finally {
      stopTimer()
      if (request.current === controller) {
        request.current = null
        if (!controller.signal.aborted) setRequestStatus('')
      }
    }
  }

  const photoStatus = photo ? 'Photo attached' : photoError
  const status = preparing ? 'Preparing photo…' : requestStatus || photoStatus

  return (
    <form onSubmit={review} className={`${cardClass} p-4`}>
      <label htmlFor="meal-description" className="mb-2 block text-[15px] font-semibold text-ink">Meal description</label>
      <textarea
        id="meal-description"
        rows={2}
        value={description}
        maxLength={TEXT_LIMIT}
        disabled={Boolean(requestStatus)}
        placeholder="Chicken, rice and a side salad"
        onChange={(event) => setDescription(event.target.value)}
        className={`${fieldClass} block resize-y`}
      />

      <input ref={camera} type="file" accept="image/*" capture="environment" onChange={(event) => void selectPhoto(event)} hidden />
      <input ref={library} type="file" accept="image/*" onChange={(event) => void selectPhoto(event)} hidden />
      {photo && (
        <div className="mt-3 flex items-center gap-3">
          <img src={photo} alt="Attached meal photo" className="h-16 w-16 rounded-xl object-cover" />
          <button type="button" className={actionClass} onClick={() => setPhoto(null)}>
            <X size={16} aria-hidden="true" /> Remove photo
          </button>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {getToken && !photo && (
          <button
            type="button"
            className={`${actionClass} border border-border`}
            aria-expanded={choosingPhoto}
            onClick={() => setChoosingPhoto((open) => !open)}
            disabled={preparing || Boolean(requestStatus)}
          >
            <Camera size={18} aria-hidden="true" /> Add photo
          </button>
        )}
        <button
          type="submit"
          className={primaryClass}
          disabled={preparing || Boolean(requestStatus) || Boolean(getToken && !description.trim() && !photo)}
        >
          {getToken ? <Sparkles size={17} aria-hidden="true" /> : <Pencil size={16} aria-hidden="true" />}
          {getToken ? 'Estimate meal' : 'Enter meal'}
        </button>
      </div>

      {choosingPhoto && (
        <div className="mt-2 flex flex-wrap gap-1 rounded-xl bg-surface-2 p-1">
          <button type="button" className={actionClass} onClick={() => camera.current?.click()}>
            <Camera size={17} aria-hidden="true" /> Take photo
          </button>
          <button type="button" className={actionClass} onClick={() => library.current?.click()}>
            <ImagePlus size={17} aria-hidden="true" /> Photo library
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <p role="status" className="text-[14px] text-ink-secondary">{status}</p>
        {requestStatus ? (
          <button type="button" className={actionClass} onClick={() => {
            request.current?.abort()
            request.current = null
            setRequestStatus('')
          }}>
            Cancel estimate
          </button>
        ) : getToken && (
          <button type="button" className={actionClass} onClick={() => { onNotice(''); manual(description.trim()) }}>
            Enter by hand
          </button>
        )}
      </div>
    </form>
  )
}
