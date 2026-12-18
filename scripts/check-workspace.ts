// Run with: npm run test:workspace

import { parseBodyRoute } from '@/body/router'
import { pushPayload, pushTarget } from '@/lib/push-payload'
import { parseRoute } from '@/lib/router'
import { workspaceOf } from '@/lib/workspace'
import './body/check-email-code'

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
check('invite and recovery links stay outside both workspaces',
  ['#/welcome/invite/Test_code', '#/welcome/recovery', '#/welcome/unknown'].map(workspaceOf), ['welcome', 'welcome', 'welcome'])
check('welcome links have no Brain tab', parseRoute('#/welcome/invite/Test_code'), null)
check('#/body opens Home', parseBodyRoute('#/body'), { tab: 'home' })
check('every Body tab', parseBodyRoute('#/body/nutrition'), { tab: 'nutrition' })
check('Body tab with an id', parseBodyRoute('#/body/progress/abc'), { tab: 'progress', id: 'abc' })
check('unknown Body tab opens Home', parseBodyRoute('#/body/nope'), { tab: 'home' })
check('Brain task route unchanged', parseRoute('#/tasks/12'), { tab: 'today', taskId: 12 })
check('Brain history route unchanged', parseRoute('#/settings/history'), { tab: 'settings', page: 'history' })

check('broken percent encodings open the Body tab without an ID', parseBodyRoute('#/body/progress/%E2%8'), { tab: 'progress' })
check('valid encoded IDs still decode', parseBodyRoute('#/body/progress/abc%2Fdef'), { tab: 'progress', id: 'abc/def' })

const origin = 'https://app.example'
check('task and gym notification links reach their respective workspaces',
  [pushTarget('/#/tasks/12', origin), pushTarget(origin + '/#/body/training', origin)], ['/#/tasks/12', '/#/body/training'])
check('unknown, malformed and external notification links go to Today',
  [null, '//other.example/#/today', 'javascript:alert(1)', '/redirect#/today', '/#/bogus', '/#/body/body/%', '/#/tasks/12/extra']
    .map((value) => pushTarget(value, origin)), Array(7).fill('/#/today'))
check('the push text fields accept only strings', pushPayload({ title: [], body: {}, tag: 1, url: null }, origin),
  { title: 'SDSB', body: '', url: '/#/today' })
const long = 'x'.repeat(5000)
const limited = pushPayload({ title: long, body: long, tag: long, url: long }, origin)
check('push field lengths are bounded', [limited.title.length, limited.body.length, limited.tag?.length, limited.url],
  [120, 1024, 128, '/#/today'])

if (failed) {
  console.error(`${failed} failed`)
  process.exit(1)
}
