// Run with: npm run test:workspace

import { parseBodyRoute } from '@/body/router'
import { parseRoute } from '@/lib/router'
import { workspaceOf } from '@/lib/workspace'

let failed = 0
const check = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `\n      got ${JSON.stringify(got)}\n      want ${JSON.stringify(want)}`}`)
}

check('empty address is Brain', workspaceOf(''), 'brain')
check('task link is Brain', workspaceOf('#/tasks/12'), 'brain')
check('sign-in link is Brain', workspaceOf('#access_token=abc'), 'brain')
check('#/body is Body', workspaceOf('#/body'), 'body')
check('#/body/training is Body', workspaceOf('#/body/training'), 'body')
check('#/bodyguard is not Body', workspaceOf('#/bodyguard'), 'brain')
check('#/body opens Home', parseBodyRoute('#/body'), { tab: 'home' })
check('every Body tab', parseBodyRoute('#/body/nutrition'), { tab: 'nutrition' })
check('Body tab with an id', parseBodyRoute('#/body/progress/abc'), { tab: 'progress', id: 'abc' })
check('unknown Body tab opens Home', parseBodyRoute('#/body/nope'), { tab: 'home' })
check('Brain task route unchanged', parseRoute('#/tasks/12'), { tab: 'today', taskId: 12 })
check('Brain history route unchanged', parseRoute('#/settings/history'), { tab: 'settings', page: 'history' })

if (failed) {
  console.error(`${failed} failed`)
  process.exit(1)
}
