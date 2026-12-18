import { lazy, useEffect } from 'react'

import type BodyStage from './body-stage'

function Unavailable({ onFail }: Parameters<typeof BodyStage>[0]) {
  useEffect(onFail, [onFail])
  return <></>
}

export const LazyStage = lazy(() => import('./body-stage').catch(() => ({ default: Unavailable })))
