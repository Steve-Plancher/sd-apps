import { useEffect, useState } from 'react'
import { msUntilNextDay } from '@/body/lib/measure'
import { dayKey } from '@/body/lib/week'

export function useToday() {
  const [today, setToday] = useState(dayKey)

  useEffect(() => {
    let timer: number
    function refresh() {
      const now = new Date()
      setToday(dayKey(now))
      window.clearTimeout(timer)
      timer = window.setTimeout(refresh, msUntilNextDay(now))
    }
    refresh()
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  return today
}
