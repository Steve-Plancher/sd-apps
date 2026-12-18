// Writes the emails the sign-in server sends, all in one look:  node supabase/email/build.mjs
// {{ .Something }} is filled in by the server. Tables and inline styles, because mail apps ignore most CSS.
// The button opens the app, which then uses the code once. A mail scanner that opens links can't use it up.
import { mkdirSync, writeFileSync } from 'node:fs'

const APP = '{{ .SiteURL }}'
const font = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
const escape = (s) => s.replace(/&(?!\w+;)/g, '&amp;')

const app = (logo, name, text) => `
          <tr>
            <td width="56" valign="top" style="padding:0 0 18px"><img src="${APP}/brand/${logo}-dark-180.png" width="44" height="44" alt="" style="display:block;border-radius:10px"></td>
            <td valign="top" style="padding:0 0 18px;${font};font-size:16px;line-height:23px;color:#3f4a46"><strong style="color:#12201b">${name}</strong><br>${text}</td>
          </tr>`

function email({ hidden, title, lines, button, type, apps, after }) {
  const link = `${APP}/#/welcome/${type}/{{ .TokenHash }}`
  return escape(`<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${title}</title></head>
<body style="margin:0;padding:0;background:#eef2f0">
<div style="display:none;max-height:0;overflow:hidden">${hidden}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f0"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:22px;overflow:hidden">
    <tr><td style="background:#05080a"><img src="${APP}/email/header.jpg" width="560" alt="SD APPS. One app for your mind, one for your body." style="display:block;width:100%;height:auto;border:0;color:#ffffff;${font};font-size:18px"></td></tr>
    <tr><td style="padding:32px 30px 10px">
      <h1 style="margin:0 0 12px;${font};font-size:27px;line-height:33px;letter-spacing:-0.4px;color:#12201b">${title}</h1>
      ${lines.map((l) => `<p style="margin:0 0 14px;${font};font-size:17px;line-height:26px;color:#3f4a46">${l}</p>`).join('\n      ')}
    </td></tr>${apps ? `
    <tr><td style="padding:10px 30px 0"><table role="presentation" cellpadding="0" cellspacing="0">${app('sdsb', 'SDSB, for your mind', 'Your to-dos, reminders and daily habits.')}${app('sdbt', 'SDBT, for your body', 'Workouts, meals, sleep and progress.')}
    </table></td></tr>` : ''}
    <tr><td style="padding:10px 30px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#1f6f56" style="border-radius:16px">
      <a href="${link}" style="display:block;padding:17px 20px;${font};font-size:18px;font-weight:700;color:#ffffff;text-decoration:none">${button}</a>
    </td></tr></table></td></tr>
    <tr><td style="padding:12px 30px 30px;${font};font-size:14px;line-height:21px;color:#66716c">${after}</td></tr>
  </table>
  <p style="margin:16px 0 0;${font};font-size:12px;line-height:18px;color:#7b8681">SD APPS, made by Steve Plancher</p>
</td></tr></table>
</body>
</html>
`)
}

const NAME = '{{ if .Data.name }}{{ .Data.name }}{{ else }}there{{ end }}'
const FROM = '{{ if .Data.invited_by }}{{ .Data.invited_by }}{{ else }}Steve{{ end }}'
export const EMAILS = {
  invite: {
    subject: `${FROM} invited you to SD APPS`,
    html: email({
      type: 'invite', hidden: 'Pick a password and you’re in. It takes about two minutes.', title: `Hi ${NAME}, ${FROM} invited you`,
      lines: ['SD APPS is a private app with two sides. Your account is yours alone. What you write stays yours, unless you choose to share workouts.'],
      apps: true, button: 'Get started',
      after: `You’ll pick a password, then I’ll show you how to put it on your phone. The button works once, for one day. If it runs out, ask ${FROM} for a new one.<br><br>Not expecting this? You can ignore it, and nothing happens.`.replace('then I’ll show', 'then we’ll show'),
    }),
  },
  recovery: {
    subject: 'Choose a new password',
    html: email({ type: 'recovery', hidden: 'Tap the button to choose a new one.', title: 'Choose a new password', lines: ['Someone asked to reset the password for your SD APPS account. If that was you, tap the button.'], button: 'Choose a new password',
      after: 'The button works once, for one day. If you didn’t ask for this, ignore it, and your password stays the same.' }),
  },
}

// Served with the app, where the sign-in server fetches them.
const out = new URL('../../public/email/', import.meta.url)
mkdirSync(out, { recursive: true })
for (const [name, { html }] of Object.entries(EMAILS)) writeFileSync(new URL(`${name}.html`, out), html)
writeFileSync(new URL('subjects.json', out), `${JSON.stringify(Object.fromEntries(Object.entries(EMAILS).map(([k, v]) => [k, v.subject])), null, 2)}\n`)
