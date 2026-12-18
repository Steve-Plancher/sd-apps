const TEST_DEVICE_LIMIT = 5

/** Prefer the requesting browser's subscriptions, then use the newest devices. */
export function testPushDevices<T extends { user_agent: string }>(newestFirst: T[], userAgent: string): T[] {
  const preferred = userAgent ? newestFirst.filter((device) => device.user_agent === userAgent) : []
  const others = userAgent ? newestFirst.filter((device) => device.user_agent !== userAgent) : newestFirst
  return [...preferred, ...others].slice(0, TEST_DEVICE_LIMIT)
}
