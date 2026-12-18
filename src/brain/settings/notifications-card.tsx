import { Bell, BellOff, Share, Smartphone } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { currentSubscription, disablePush, enablePush, pushSupport, sendTestPush } from '@/lib/push'
import { cn } from '@/lib/utils'

const failure = (err: unknown) => ({ tone: 'error' as const, text: err instanceof Error ? err.message : 'Something went wrong' })

/** This device's notification state, with the one action that makes sense for it. */
export function NotificationsCard() {
  const support = pushSupport()
  const [subscribed, setSubscribed] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const permission = support === 'ok' ? Notification.permission : 'default'

  useEffect(() => {
    let active = true
    void currentSubscription().then(
      (subscription) => { if (active) setSubscribed(!!subscription) },
      (err: unknown) => {
        if (!active) return
        setSubscribed(false)
        setMessage(failure(err))
      },
    )
    return () => { active = false }
  }, [])

  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    setMessage(null)
    try {
      await work()
    } catch (err) {
      setMessage(failure(err))
    } finally {
      setBusy(false)
    }
  }

  const card = 'glass rounded-[26px] p-4'
  const feedback = message && (
    <p className={cn('mt-3 text-[13px]', message.tone === 'ok' ? 'text-accent' : 'text-critical')} role="status">
      {message.text}
    </p>
  )

  if (support === 'ios-needs-home-screen') {
    return (
      <div className={card}>
        <p className="flex items-center gap-2 text-[16px] font-semibold text-ink">
          <Smartphone size={18} className="text-accent" aria-hidden="true" />
          Open SDSB from your Home Screen
        </p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-ink-secondary">
          iPhone only allows notifications for web apps opened from the Home Screen. In Safari, tap{' '}
          <Share size={14} className="inline align-[-2px]" aria-label="Share" /> then <b>Add to Home Screen</b>, open
          SDSB from its icon, and come back here.
        </p>
      </div>
    )
  }

  if (support === 'unsupported') {
    return (
      <p className={cn(card, 'text-[15px] text-ink-muted')}>This browser can’t show notifications from SDSB.</p>
    )
  }

  if (permission === 'denied') {
    return (
      <div className={card}>
        <p className="flex items-center gap-2 text-[16px] font-semibold text-ink">
          <BellOff size={18} className="text-critical" aria-hidden="true" />
          Notifications are blocked
        </p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-ink-secondary">
          Turn them back on in your phone’s Settings → Notifications → SDSB, then reopen SDSB.
        </p>
        {feedback}
      </div>
    )
  }

  return (
    <div className={card}>
      <p className="flex items-center gap-2 text-[16px] font-semibold text-ink">
        <Bell size={18} className={subscribed ? 'text-accent' : 'text-ink-muted'} aria-hidden="true" />
        {subscribed ? 'On for this device' : 'Off on this device'}
      </p>
      <p className="mt-1 text-[14px] text-ink-muted">
        {subscribed
          ? 'Reminders arrive even when SDSB is closed.'
          : 'Turn on to get task reminders on this phone or computer.'}
      </p>

      <div className="mt-3 flex flex-wrap gap-2" aria-busy={busy}>
        {subscribed ? (
          <>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const r = await sendTestPush()
                  setMessage(
                    r.sent > 0
                      ? { tone: 'ok', text: `Sent to ${r.sent} ${r.sent === 1 ? 'device' : 'devices'}. It should appear in a few seconds.` }
                      : { tone: 'error', text: 'No device received it. Try turning notifications off and on again.' },
                  )
                })
              }
            >
              Send test notification
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await disablePush()
                  setSubscribed(false)
                })
              }
            >
              Turn off
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={busy || subscribed === null}
            onClick={() =>
              run(async () => {
                const result = await enablePush()
                if (result === 'denied') setMessage({ tone: 'error', text: 'Permission wasn’t given, so notifications stay off.' })
                else setSubscribed(true)
              })
            }
          >
            {busy ? 'Turning on…' : 'Turn on notifications'}
          </Button>
        )}
      </div>

      {feedback}
    </div>
  )
}
