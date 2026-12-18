import { useLayoutEffect, useSyncExternalStore } from 'react'

/* How a screen shares the display with the stage behind it. Both sides use it: Body's stage
   is the 3D person, Brain's is the growth rings. */

/** Phones only: how much of the screen the panels leave to the stage. 'behind' is none, so it steps back. */
export type Room = 'home' | 'tall' | 'window' | 'workout' | 'behind'
export type Box = { left: number; right: number; top: number; bottom: number }

let room: Room = 'behind'
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** Set by PageTitle, or by a screen that lays out its own gap. */
export function useRoom(next: Room) {
  useLayoutEffect(() => {
    if (room === next) return
    room = next
    for (const listener of listeners) listener()
  }, [next])
}
export const useCurrentRoom = () => useSyncExternalStore(subscribe, () => room)

/** The same width as --breakpoint-split in index.css. */
const wide = () => window.matchMedia('(min-width: 44rem)')
const subscribeWide = (listener: () => void) => {
  const query = wide()
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}
/** Wide screens put the stage on the left and the panels on the right. */
export const useWide = () => useSyncExternalStore(subscribeWide, () => wide().matches)

/** The part of the screen the stage should fit in, 0-1 from the top left. */
export const BOXES: Record<Room | 'wide', Box> = {
  wide: { left: 0.01, right: 0.46, top: 0.1, bottom: 0.96 },
  home: { left: 0, right: 1, top: 0.085, bottom: 0.565 },
  tall: { left: 0, right: 1, top: 0.085, bottom: 0.49 },
  window: { left: 0, right: 1, top: 0.085, bottom: 0.37 },
  workout: { left: 0, right: 1, top: 0.09, bottom: 0.28 },
  behind: { left: 0, right: 1, top: 0.085, bottom: 0.49 },
}
