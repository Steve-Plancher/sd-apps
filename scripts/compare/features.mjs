// Uses every Body feature in both versions, the way a person would. Anything that saves is
// checked again after a reload.   node scripts/compare/features.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { stripVTControlCharacters } from 'node:util'
process.env.SMALL_DATA = '1'
import { IPHONE, launch, OUT, serve, watch } from './shared.mjs'

const b = (p, name) => p.getByRole('button', { name, exact: true })
const see = (p, text) => p.getByText(text).first().waitFor()
const head = (p, name) => p.getByRole('heading', { name, exact: true }).first().waitFor()
const tab = (p, name) => p.getByRole('link', { name, exact: true }).locator('visible=true').click()
const must = (ok, why) => { if (!ok) throw new Error(why) }
const gone = (p, text) => p.getByText(text).first().waitFor({ state: 'detached' })
const start = async (p) => { await b(p, 'Start workout').click(); await b(p, 'Done').click(); await head(p, 'Leg press') }
const logSet = async (p, weight, next) => { await p.getByLabel(/^Weight/).fill(weight); await b(p, 'Done').click(); if (next) await head(p, next) }
const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

/** [area, feature, address to start from, what to do] */
const FEATURES = [
  ['Whole app', 'Logo flips between Brain and Body', '#/body/home', async (p) => { await b(p, 'Switch to Brain').click(); await see(p, 'Water the test plant'); await b(p, 'Switch to Body').click(); await see(p, 'visits this week') }],
  ['Whole app', 'Five tabs, and settings from the gear', '#/body/home', async (p) => { for (const t of ['Training', 'Nutrition', 'Body', 'Progress']) { await tab(p, t); await p.getByRole('heading', { level: 1, name: t }).waitFor() } await p.getByRole('link', { name: 'Settings' }).click(); await head(p, 'Body settings') }],
  ['Whole app', 'Back button, and opening a link to any screen', '#/body/progress/weight', async (p) => { await head(p, 'Weight'); await tab(p, 'Training'); await head(p, 'Training'); await p.goBack(); await head(p, 'Weight') }],
  ['Home', '3D body turns: drag, Front and Back', '#/body/home', async (p) => { const c = p.locator('canvas[data-ready=true]'); await c.waitFor({ timeout: 60000 }); await p.waitForTimeout(6000); const one = await c.screenshot({ timeout: 40000 }); await b(p, 'back').click(); await p.waitForTimeout(5000); must(!one.equals(await c.screenshot({ timeout: 40000 })), 'did not turn') }],
  ['Home', 'Tapping a muscle on the 3D body opens it', '#/body/home', async (p) => { const c = p.locator('canvas[data-ready=true]'); await c.waitFor({ timeout: 60000 }); await p.waitForTimeout(500); const box = await c.boundingBox(); for (const [x, y] of [[0.46, 0.27], [0.5, 0.28], [0.47, 0.6], [0.44, 0.3]]) { await p.mouse.click(box.x + box.width * x, box.y + box.height * y); if (await p.getByRole('dialog').waitFor({ timeout: 900 }).then(() => true, () => false)) return } throw new Error('no muscle opened') }],
  ['Home', 'Four layers, remembered', '#/body/home', async (p) => { await b(p, 'Layers').click(); must(await p.getByRole('checkbox').count() >= 4, 'fewer than four'); await p.getByRole('checkbox', { name: /body fat/ }).click(); await see(p, /Estimated body fat: /); await p.reload(); await see(p, /Estimated body fat: /) }],
  ['Home', 'Measurement changes, lean mass', '#/body/home', async (p) => { await b(p, 'Layers').click(); await p.getByRole('checkbox', { name: /Measurement/ }).click(); await p.getByRole('checkbox', { name: /lean mass/ }).click(); await see(p, 'Waist −1 in'); await see(p, /Estimated lean mass/) }],
  ['Home', 'Muscle list: exercises, video, written steps, pictures', '#/body/home', async (p) => { must(await p.locator('main li img').count() === 14, 'pictures'); await p.getByRole('button', { name: /^Lats/ }).click(); await p.getByRole('button', { name: /Seated cable row/ }).click(); await p.waitForFunction(() => document.querySelector('dialog video')?.readyState >= 2); must(await p.locator('dialog ol li').count() === 3, 'steps'); await b(p, 'Close').click(); await p.getByRole('dialog').waitFor({ state: 'detached' }) }],
  ['Home', 'Start or continue workout, visits this week', '#/body/home', async (p) => { await see(p, '0 of 3'); await p.getByRole('link', { name: 'Start workout' }).click(); await b(p, 'Start workout').click(); await head(p, 'Warm-up'); await tab(p, 'Home'); await p.getByRole('link', { name: 'Continue workout' }).waitFor() }],
  ['Training', 'Last weight, reps and effort filled in; plus and minus', '#/body/training', async (p) => { await start(p); await see(p, 'Last time: 100 lb × 8, 4 left'); must(await p.getByLabel(/^Weight/).inputValue() === '100', 'prefill'); await b(p, 'Increase weight (lb)').click(); must(await p.getByLabel(/^Weight/).inputValue() === '110', 'plus') }],
  ['Training', 'Log sets, finish, "That counts"', '#/body/training', async (p) => { await start(p); await b(p, '3 reps left').click(); await logSet(p, '105', 'Seated chest press'); await logSet(p, '', 'Seated cable row'); await logSet(p, '40', 'Seated leg curl'); await logSet(p, '30', 'Visit summary'); await b(p, 'Good').click(); await b(p, 'Finish visit').click(); await see(p, 'That counts'); await p.reload(); await tab(p, 'Home'); await see(p, '1 of 3') }],
  ['Training', 'Short version and back to full', '#/body/training', async (p) => { await start(p); await b(p, 'Short version').click(); await see(p, /Short visit/); await b(p, 'Full version').click(); await see(p, /Full visit/) }],
  ['Training', 'Skip, jump to any step, undo, edit and extra sets', '#/body/training', async (p) => { await start(p); await logSet(p, '100', 'Seated chest press'); await b(p, 'Skip exercise').click(); await head(p, 'Seated cable row'); await p.getByText('Workout steps').click(); await p.getByRole('button', { name: /^Leg press/ }).click(); await head(p, 'Leg press'); await b(p, 'Edit Leg press set 1').click(); await p.getByRole('dialog').getByLabel(/^Weight/).fill('115'); await p.getByRole('dialog').getByRole('button', { name: 'Done' }).click(); await see(p, '115 lb × 8'); await p.getByRole('button', { name: /extra set|Second set/ }).first().click(); await p.getByRole('dialog').getByRole('button', { name: 'Done' }).click(); await see(p, 'Set 2'); await b(p, 'Undo Leg press set 2').click(); await gone(p, 'Set 2') }],
  ['Training', 'Refresh lands on the same step', '#/body/training', async (p) => { await start(p); await logSet(p, '100', 'Seated chest press'); await p.reload(); await head(p, 'Seated chest press') }],
  ['Training', 'Finish early, keep or discard a visit', '#/body/training', async (p) => { await start(p); await b(p, 'Finish early').click(); await head(p, 'Visit summary'); await b(p, 'Discard visit').click(); await b(p, 'Keep visit').click(); await b(p, 'Discard visit').click(); await p.getByRole('dialog').getByRole('button', { name: 'Discard visit' }).click(); await b(p, 'Start workout').waitFor() }],
  ['Training', 'How to do it, and Watch how', '#/body/training', async (p) => { await start(p); await p.getByText('How to do it').click(); must(await p.locator('main details ol li').first().isVisible(), 'steps'); await p.getByRole('button', { name: /^Watch how/ }).click(); await p.getByRole('dialog').locator('video').waitFor() }],
  ['Training', 'Full and short visit counts, link to history', '#/body/training', async (p) => { await see(p, 'Full visits'); await p.getByRole('link', { name: 'Workout history' }).click(); await head(p, 'Workout history') }],
  ['Training', 'Edit routine: name, sets, reps, order, add, remove', '#/body/training/routine', async (p) => { await p.getByLabel('Routine name').press('End'); await p.getByLabel('Routine name').pressSequentially(' plus'); await p.getByLabel('Sets').first().fill('2'); await b(p, 'Move Leg press down').click(); await p.waitForTimeout(150); await b(p, 'Remove Seated leg curl').click(); await p.getByRole('heading', { name: 'Seated leg curl' }).waitFor({ state: 'detached' }); await b(p, 'Add exercise').click(); await p.getByRole('searchbox').fill('plank'); await b(p, 'Add Plank').click(); await p.getByRole('dialog').waitFor({ state: 'detached' }); await p.reload(); await p.waitForFunction(() => document.querySelector('main input')?.value === 'Starter workout plus'); must((await p.locator('main ol h2').allInnerTexts()).join() === 'Seated chest press,Leg press,Seated cable row,Plank', 'order'); must(await p.getByLabel('Sets').nth(1).inputValue() === '2', 'sets') }],
  ['Training', 'Edit the short version, restore the starter plan', '#/body/training/routine', async (p) => { await b(p, 'Short version').click(); await p.getByLabel('Warm-up minutes').fill('3'); await p.reload(); await b(p, 'Short version').click(); must(await p.getByLabel('Warm-up minutes').inputValue() === '3', 'short'); await b(p, 'Restore starter plan').click(); await p.getByRole('dialog').getByRole('button', { name: 'Restore starter plan' }).click(); await p.getByRole('dialog').waitFor({ state: 'detached' }); must(await p.getByLabel('Warm-up minutes').inputValue() === '5', 'restored') }],
  ['Nutrition', 'Day totals, missing values, past days', '#/body/nutrition', async (p) => { await see(p, '200'); await see(p, 'Missing'); await b(p, 'Previous day').click(); await see(p, 'Past day'); await b(p, 'Next day').click(); await see(p, 'Today') }],
  ['Nutrition', 'Enter a meal by hand, with several foods', '#/body/nutrition', async (p) => { await p.getByLabel('Meal description').fill('eggs and toast'); await b(p, 'Enter meal').click(); const d = p.getByRole('dialog'); await d.getByLabel('Meal name').fill('Breakfast'); await d.getByLabel('Food name').first().fill('Eggs'); await d.getByLabel('Calories').first().fill('180'); await d.getByLabel('Protein (g)').first().fill('12,5'); await b(p, 'Add food').click(); await d.getByLabel('Food name').nth(1).fill('Toast'); await b(p, 'Save meal').click(); await d.waitFor({ state: 'detached' }); await p.reload(); await see(p, 'Breakfast'); await see(p, '380') }],
  ['Nutrition', 'Edit and delete a meal', '#/body/nutrition', async (p) => { await b(p, 'Edit Lunch').click(); await p.getByRole('dialog').getByLabel('Calories').fill('250'); await b(p, 'Save meal').click(); await see(p, 'Meal updated.'); await p.reload(); await see(p, '250'); await b(p, 'Delete Lunch').click(); await p.getByRole('dialog').getByRole('button', { name: /^(Delete|Remove)/ }).click(); await see(p, 'Meal deleted.') }],
  ['Nutrition', 'Saved meals: save, log in one tap, rename, remove', '#/body/nutrition', async (p) => { await b(p, 'Save Lunch for later').click(); await p.getByRole('dialog').getByRole('textbox').fill('Usual lunch'); await b(p, 'Save for later').click(); await see(p, 'Usual lunch saved for later.'); await b(p, 'Log Usual lunch').click(); await see(p, 'Usual lunch logged.'); await b(p, 'Manage Usual lunch').click(); await p.getByRole('dialog').getByRole('textbox').fill('My lunch'); await b(p, 'Save name').click(); await see(p, 'Saved meal renamed.'); await p.reload(); await b(p, 'Manage My lunch').click(); await b(p, 'Remove saved meal').click(); await p.getByRole('dialog').getByRole('button', { name: /^Remove/ }).click(); await see(p, 'Saved meal removed.') }],
  ['Nutrition', 'Supplements: log, and add again', '#/body/nutrition', async (p) => { await p.getByLabel('Name', { exact: true }).fill('Magnesium'); await p.getByLabel('Amount').fill('200 mg'); await b(p, 'Log supplement').click(); await see(p, 'Magnesium added to supplements.'); await b(p, 'Log Magnesium, 200 mg again').click(); await p.waitForTimeout(200); await p.reload(); await p.locator('main li', { hasText: 'Magnesium' }).nth(1).waitFor() }],
  ['Nutrition', 'Note while the AI is off (the photo button shows once it is on)', '#/body/nutrition', async (p) => { await b(p, 'Enter meal').click(); await see(p, /isn’t connected yet/) }],
  ['Body', 'Sleep: log, edit, delete', '#/body/body/sleep', async (p) => { await p.getByLabel('Night of').fill(day(5)); await p.getByLabel('Hours slept').fill('8,5'); await p.getByLabel('Sleep quality').selectOption('5'); await b(p, 'Log sleep').click(); await see(p, '8.5 h · 5/5'); await p.getByRole('button', { name: /^Edit 8.5 h/ }).click(); await p.getByLabel('Hours slept').nth(1).fill('9'); await p.getByLabel('Hours slept').nth(1).blur(); await see(p, '9 h · 5/5'); await p.reload(); await p.getByRole('button', { name: /^Edit 9 h/ }).click(); await b(p, 'Delete…').click(); await b(p, 'Delete entry').click(); await gone(p, '9 h · 5/5') }],
  ['Body', 'Weight: log in lb or kg, edit, delete', '#/body/body/weight', async (p) => { await p.getByLabel('Unit').selectOption('kg'); await p.getByLabel(/^Weight/).fill('88'); await b(p, 'Log weight').click(); await see(p, '88 kg'); await p.reload(); await p.getByRole('button', { name: /^Edit 88 kg/ }).click(); await b(p, 'Delete…').click(); await b(p, 'Delete entry').click(); await gone(p, '88 kg') }],
  ['Body', 'Tape: eight sites, odd-value question, How to measure', '#/body/body/tape', async (p) => { must(await p.getByLabel('Measurement site').locator('option').count() === 8, 'sites'); await p.getByLabel('Measurement site').selectOption('waist'); await p.getByLabel(/^Waist/).fill('85'); await see(p, /Is it in cm/); await p.getByRole('button', { name: /^How to measure/ }).click(); await p.getByRole('dialog').locator('canvas[data-ready=true]').waitFor({ timeout: 60000 }); await p.keyboard.press('Escape'); must(await p.getByLabel(/^Waist/).inputValue() === '85', 'kept') }],
  ['Body', 'Body-fat range and how it is worked out', '#/body/body', async (p) => { await see(p, '19–27%'); await p.getByText('How this is worked out').click() }],
  ['Body', 'Edit goal, visits, units, birthday and height', '#/body/body/profile', async (p) => { await p.getByLabel('Goal note (optional)').pressSequentially('feel better daily'); await p.getByLabel('Visits per week').selectOption('2'); await b(p, 'Metric: kg, cm').click(); await p.getByLabel('Height (cm)').fill('180'); await p.waitForTimeout(200); await p.reload(); must(await p.getByLabel('Goal note (optional)').inputValue() === 'feel better daily', 'note'); must(await p.getByLabel('Height (cm)').inputValue() === '180', 'height'); await tab(p, 'Home'); await see(p, '0 of 2') }],
  ['Progress', 'Weekly review: reason, note, accept a weight', '#/body/progress', async (p) => { await p.getByRole('radio', { name: 'Work' }).check(); await p.getByLabel('Note (optional)').fill('busy'); await b(p, 'Save answer').click(); await b(p, 'Accept suggestion for Leg press').click(); await see(p, 'Accepted'); await p.reload(); await see(p, 'Accepted'); must(await p.getByText('What got in the way?').count() === 0, 'asks again'); await tab(p, 'Training'); await start(p); must(await p.getByLabel(/^Weight/).inputValue() === '110', 'not used') }],
  ['Progress', 'Weekly review: skip, keep the same', '#/body/progress', async (p) => { await b(p, 'Skip').click(); await b(p, 'Keep the same for Leg press').click(); await see(p, 'Kept the same') }],
  ['Progress', 'Trends for visits, strength, weight, tape, fat, food, sleep', '#/body/progress/strength', async (p) => { await see(p, '90 lb × 8 to 100 lb × 8 at similar effort'); for (const a of ['visits', 'weight', 'tape', 'body-fat', 'nutrition', 'sleep']) { await p.evaluate((h) => { location.hash = h }, `#/body/progress/${a}`); await p.waitForTimeout(350); must((await p.locator('main').innerText()).length > 40, a) } }],
  ['Progress', 'History: change date, type, feel and sets', '#/body/progress/workout:w9', async (p) => { await p.getByLabel('Visit type').selectOption('short'); await p.getByLabel('How it felt').selectOption('rough'); await p.getByLabel('Reps', { exact: true }).fill('7'); await p.getByLabel('Reps', { exact: true }).blur(); await p.getByLabel('Workout date').fill(day(10)); await p.getByLabel('Workout date').blur(); await p.waitForTimeout(250); await p.reload(); must([await p.getByLabel('Visit type').inputValue(), await p.getByLabel('How it felt').inputValue(), await p.getByLabel('Reps', { exact: true }).inputValue(), await p.getByLabel('Workout date').inputValue()].join() === `short,rough,7,${day(10)}`, 'not kept') }],
  ['Progress', 'History: delete asks first', '#/body/progress/workout:w9', async (p) => { p.once('dialog', (d) => d.dismiss()); await b(p, 'Delete workout').click(); must(await p.getByLabel('Visit type').count() === 1, 'deleted anyway'); p.once('dialog', (d) => d.accept()); await b(p, 'Delete workout').click(); await head(p, 'Workout history'); await see(p, '4 finished workouts') }],
  ['Progress', 'Doctor summary: dates, copy, print', '#/body/progress/doctor', async (p) => { await p.evaluate(() => { window.print = () => { window.printed = true } }); await b(p, 'Copy').click(); await see(p, 'Summary copied.'); must((await p.evaluate(() => navigator.clipboard.readText())).includes('Workouts'), 'clipboard'); await b(p, 'Print').click(); must(await p.evaluate(() => window.printed), 'print') }],
  ['Settings', 'Backup: download, then restore on another device', '#/body/settings', async (p, { fresh }) => { const [d] = await Promise.all([p.waitForEvent('download'), b(p, 'Download backup').click()]); const file = `${OUT}/backup-${Math.random()}.json`; await d.saveAs(file); const data = JSON.parse(readFileSync(file)); must(data.app === 'sdbt' && data.records.workout.length === 5, 'file'); const q = await fresh('#/body/settings'); await q.getByLabel('Backup file').setInputFiles(file); await see(q, /Restored \d+ records/); await q.reload(); await tab(q, 'Progress'); await see(q, 'Weekly review') }],
  ['Settings', 'Light, Dark and System', '#/body/settings', async (p) => {
    // The new version keeps Body dark until it's told to follow. Either way: pick Light and Dark, and it stays.
    const follow = p.getByRole('checkbox', { name: 'Use this in Body too' }); await p.getByRole('radio', { name: 'Light', exact: true }).waitFor()
    if (await follow.count()) await p.getByText('Use this in Body too').click()
    const ink = () => p.evaluate(() => { const at = document.querySelector('main [role=radiogroup]').previousElementSibling ?? document.body; const card = [...document.querySelectorAll('main .glass, main .bg-surface-1')].at(-1); return Number(getComputedStyle(card ?? at).color.match(/\d+/)[0]) })
    await p.getByRole('radio', { name: 'Light', exact: true }).click(); must(await ink() < 90, 'light'); await p.reload(); await p.getByRole('radio', { name: 'Light', exact: true }).waitFor(); must(await ink() < 90, 'light after a reload')
    await p.getByRole('radio', { name: 'Dark', exact: true }).click(); must(await ink() > 200, 'dark') }],
  ['Settings', 'Sharing: make a code, accept, see workouts, stop', '#/body/settings', async (p, { shares }) => { await p.getByLabel(/Your first name/).fill('Alex'); await b(p, 'Make a code').click(); await see(p, 'AB12CD34EF'); await p.getByLabel('Or enter theirs').fill('zz99'); shares.push({ owner_id: 'them', viewer_id: '00000000-0000-4000-8000-000000000182', owner_name: 'Sam' }); await b(p, 'Accept and share').click(); await see(p, 'Sharing with Sam'); await b(p, 'See workouts').click(); await see(p, 'No finished workouts yet.'); await b(p, 'Stop sharing').click(); await gone(p, 'Sharing with Sam') }],
  ['Settings', 'Reminders section, where the data is, credits, version', '#/body/settings', async (p) => { await see(p, 'add this app to your Home Screen'); await see(p, 'Saved on this device and on your server.'); await see(p, /v\d+\.\d+\.\d+/); await p.getByRole('link', { name: 'Credits' }).click(); await head(p, 'Credits'); must(await p.getByRole('link', { name: 'male', exact: true }).getAttribute('href') === '/body/model/male.glb', 'download') }],
  ['Settings', 'Build a workout, and its note while the AI is off', '#/body/settings/plan', async (p) => { await see(p, /isn’t connected yet/); await p.getByRole('link', { name: 'Edit my workout' }).click(); await head(p, 'Edit routine') }],
  ['Settings', 'Sign out', '#/body/settings', async (p) => { await b(p, 'Sign out').click(); await p.getByRole('button', { name: /sign in/i }).first().waitFor() }],
  ['Setup', 'Required answers, safety check, skip tape, kept if closed', 'empty', async (p) => {
    const next = () => b(p, 'Continue').click()
    if (await p.getByRole('heading', { level: 1, name: /Set up Body|set up SDBT/ }).innerText() === 'Set up Body') { // The version before the easy setup.
      await next(); await next(); await next(); await see(p, 'Choose your gender.'); await b(p, 'Male').click(); await p.getByLabel('Birthday').fill('1991-06-01'); await p.getByLabel('Height: feet').selectOption('6'); await next(); await p.getByLabel('Weight (lb)', { exact: true }).fill('230'); await p.reload(); must(await p.getByLabel('Weight (lb)', { exact: true }).inputValue() === '230', 'draft'); await next(); await p.getByRole('button', { name: /^Skip until/ }).click(); await p.getByLabel('Your answer').selectOption('yes'); await see(p, 'Please check with your doctor'); await b(p, 'Finish setup').click()
    } else {
      await b(p, 'Start').click(); await p.getByRole('button', { name: /^Lose body fat/ }).click(); await b(p, 'Male').click(); await head(p, 'When were you born?'); await next(); await see(p, 'Enter your birthday.'); await p.getByLabel('Birthday').fill('1991-06-01'); await next(); await next(); await p.getByLabel('Weight (lb)', { exact: true }).fill('230'); await p.reload(); must(await p.getByLabel('Weight (lb)', { exact: true }).inputValue() === '230', 'draft'); await next(); await next(); await b(p, 'Yes, something applies').click(); await see(p, 'Please check with your doctor'); await next(); await p.getByRole('button', { name: /^Remind me on/ }).click()
    }
    await see(p, 'visits this week'); await p.reload(); await see(p, 'visits this week') }],
  ['Setup', 'Under 18: parent note, no body-fat numbers', 'empty', async (p) => {
    const next = () => b(p, 'Continue').click()
    if (await p.getByRole('heading', { level: 1, name: /Set up Body|set up SDBT/ }).innerText() === 'Set up Body') { await next(); await next(); await b(p, 'Female').click() }
    else { await b(p, 'Start').click(); await p.getByRole('button', { name: /^Build muscle/ }).click(); await b(p, 'Female').click() }
    await p.getByLabel('Birthday').fill('2012-06-01'); await see(p, 'Please use Body with a parent or doctor.') }],
]

mkdirSync(OUT, { recursive: true })
const browser = await launch()
const results = FEATURES.map(([area, feature]) => ({ area, feature }))
const hosts = { OLD: new Set(), NEW: new Set() }
const only = process.env.ONLY
// One after the other: two 3D bodies at once make slow computers miss the time limits.
for (const version of ['OLD', 'NEW']) {
  const site = await serve(version)
  // Read once: a page that is closing can still send a last change to the server.
  const sample = await (await fetch(`${site.url}body/v1/records?seq=gt.0`, { headers: { authorization: 'Bearer x' } })).json()
  for (const [i, [, feature, from, run]] of FEATURES.entries()) {
    if (only && !feature.includes(only)) continue
    const contexts = []
    // Every feature starts from the same saved data, and what it changes stays with it.
    const open = async (hash, empty) => {
      const c = await browser.newContext({ ...IPHONE, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] })
      contexts.push(c)
      watch(c, hosts[version])
      const rows = empty ? [] : sample
      const own = new Map(rows.map((r) => [`${r.kind}/${r.id}`, r]))
      let seq = 5000
      await c.route('**/body/v1/**', async (r) => {
        const url = new URL(r.request().url())
        const body = r.request().postDataJSON?.()
        if (url.pathname.endsWith('/records')) return r.fulfill({ json: [...own.values()].filter((x) => x.seq > Number(url.searchParams.get('seq').slice(3))).sort((a, z) => a.seq - z.seq) })
        if (url.pathname.endsWith('/sync_records')) return r.fulfill({ json: body.p_rows.map((x) => { const k = `${x.kind}/${x.id}`; if (!own.has(k) || own.get(k).updated_at < x.updated_at) own.set(k, { ...x, seq: ++seq }); return own.get(k) }) })
        if (url.pathname.endsWith('/shares')) return r.fulfill({ json: shares })
        if (url.pathname.endsWith('/create_share_code')) return r.fulfill({ json: 'AB12CD34EF' })
        if (url.pathname.endsWith('/accept_share_code')) return r.fulfill({ json: 'Sam' })
        return r.fulfill({ json: url.pathname.includes('shared_workouts') ? [] : null })
      })
      const p = await c.newPage()
      p.setDefaultTimeout(9000)
      p.on('pageerror', (e) => errors.push(e.message))
      await p.goto(site.url + hash)
      return p
    }
    const shares = []
    const errors = []
    let problem
    try {
      const p = await open(from === 'empty' ? '#/body/home' : from, from === 'empty')
      if (from !== 'empty') await p.locator('main h1').first().waitFor()
      await run(p, { shares, fresh: (hash) => open(hash, true) })
      if (errors.length) problem = errors[0]
    } catch (e) { problem = stripVTControlCharacters(e.message).split('\n').slice(0, 3).join(' ').slice(0, 220) }
    results[i][version] = problem ?? 'works'
    for (const c of contexts) await c.close()
  }
  await site.stop()
}
await browser.close()
const bad = results.filter((r) => (['OLD', 'NEW'].some((v) => r[v] && r[v] !== 'works')))
for (const r of bad) console.log(`${r.area} / ${r.feature}\n   OLD ${r.OLD}\n   NEW ${r.NEW}`)
const count = (v) => `${results.filter((r) => r[v] === 'works').length} of ${results.filter((r) => r[v]).length}`
console.log(`OLD ${count('OLD')}, NEW ${count('NEW')}. Addresses: ${[...hosts.OLD]} | ${[...hosts.NEW]}`)
if (!only) writeFileSync(`${OUT}/features.json`, JSON.stringify(results, null, 1))
