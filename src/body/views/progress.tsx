import { CalendarDays, ChevronRight, ClipboardList, Dumbbell, Footprints, Moon, Percent, Ruler, Scale, Utensils } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { DoctorSummary } from '@/body/components/progress/doctor'
import { WeeklyReview } from '@/body/components/progress/review'
import { FatTrend, NutritionTrend, SleepTrend, StrengthTrend, TapeTrend, VisitBars, VisitsTrend, WeightTrend } from '@/body/components/progress/trends'
import { BackLink, focus, panel, ProgressLink, sparse } from '@/body/components/progress/ui'
import { WorkoutDetail, WorkoutHistory } from '@/body/components/progress/workouts'
import { reviewReady, welcomeBack } from '@/body/lib/coach'
import { fatRange, progressData, sampleCount, strengthVisits, visitWeeks, type DateRange, type ProgressRecords } from '@/body/lib/progress'
import { tidy } from '@/body/lib/units'
import { addDays, ageOn, dayKey } from '@/body/lib/week'
import { bodyHrefTo } from '@/body/router'
import { useProfile, useRecords } from '@/body/store'
import { PageTitle } from '@/components/layout/app-shell'

const AREAS = {
  visits: 'Visits', strength: 'Strength', weight: 'Weight', tape: 'Tape measurements', 'body-fat': 'Body fat estimate',
  nutrition: 'Nutrition', sleep: 'Sleep',
}

export function ProgressView({ id }: { id?: string }) {
  const workouts = useRecords('workout')
  const readings = useRecords('reading')
  const meals = useRecords('meal')
  const sleep = useRecords('sleep')
  const profile = useProfile()
  const records = useMemo(() => ({ workouts, readings, meals, sleep, profile }), [workouts, readings, meals, sleep, profile])
  const [range, setRange] = useState<DateRange>({ from: '', through: '' })
  const today = dayKey()

  if (id === 'workouts') return <WorkoutHistory workouts={workouts} range={range} setRange={setRange} today={today} />
  if (id?.startsWith('workout:')) {
    const workoutId = id.slice('workout:'.length)
    return <WorkoutDetail key={workoutId} workout={workouts.find((w) => w.id === workoutId)} today={today} />
  }
  if (id === 'doctor') return <DoctorSummary records={records} today={today} />
  if (id && Object.hasOwn(AREAS, id)) return <ProgressTrend key={id} area={id as keyof typeof AREAS} records={records} today={today} />
  return <ProgressOverview records={records} />
}

function ProgressOverview({ records }: { records: ProgressRecords }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = new Date()
      setNow((current) => dayKey(next) !== dayKey(current) || reviewReady(next).weekStart !== reviewReady(current).weekStart ? next : current)
    }, 60_000)
    return () => window.clearInterval(timer)
  }, [])
  const today = dayKey(now)
  const { workouts, profile } = records
  const data = useMemo(() => progressData(records, { from: '', through: today }), [records, today])
  const weeks = useMemo(() => visitWeeks(workouts, today), [workouts, today])
  const current = weeks.at(-1)!
  const visits = current.full + current.short
  const target = profile?.weeklyTarget
  const weight = data.weight.at(-1)
  const fat = data.fat.at(-1)
  const tape = data.tape.filter(({ points }) => points.length).length
  const latestVisit = data.visits[0]
  const recentVisit = latestVisit && latestVisit.date >= addDays(today, -6)
  const trained = useMemo(() => strengthVisits(data.visits, data.weightUnit).size, [data.visits, data.weightUnit])

  return <>
    <PageTitle title="Progress" />
    <WeeklyReview workouts={workouts} profile={profile} now={now} />
    {recentVisit && welcomeBack(workouts, now) && <p className="mb-4 rounded-xl bg-surface-2 px-4 py-3 text-[15px] font-semibold text-ink">Welcome back. That visit counts.</p>}
    <a href={bodyHrefTo('progress', 'visits')} className={`${panel} ${focus} mb-4 block p-4 hover:border-border-strong sm:p-5`}>
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-accent"><Footprints size={20} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-bold text-ink">Visits this week</h2>
          <p className="text-[14px] text-ink-secondary">{visits}{target ? ` of ${target}` : ''} {target ? 'visits' : visits === 1 ? 'visit' : 'visits'} · {current.full} full · {current.short} short</p>
        </div>
        <ChevronRight size={18} className="text-ink-muted" aria-hidden="true" />
      </div>
      <div className="mt-3"><VisitBars weeks={weeks} target={target} compact /></div>
      <p className="mt-1 text-[13px] text-ink-muted">Last 8 weeks</p>
      <span className="sr-only">{weeks.map((week) => sampleCount(week.full + week.short, 'visit')).join(', ')} in order from oldest to newest.</span>
    </a>
    <div className="grid gap-2 sm:grid-cols-2">
      <div className={`${panel} overflow-hidden`}><ProgressLink area="strength" title={AREAS.strength} icon={Dumbbell} detail={trained ? sampleCount(trained, 'exercise') + ' logged' : sparse} /></div>
      <div className={`${panel} overflow-hidden`}><ProgressLink area="weight" title={AREAS.weight} icon={Scale} detail={weight ? `Latest ${tidy(weight.value)} ${data.weightUnit}` : sparse} /></div>
      <div className={`${panel} overflow-hidden`}><ProgressLink area="tape" title={AREAS.tape} icon={Ruler} detail={tape ? `${sampleCount(tape, 'site')} measured` : sparse} /></div>
      {(!profile || ageOn(profile.birthday, dayKey()) >= 18) && <div className={`${panel} overflow-hidden`}><ProgressLink area="body-fat" title={AREAS['body-fat']} icon={Percent} detail={fat ? fatRange(fat.low, fat.high) : sparse} /></div>}
      <div className={`${panel} overflow-hidden`}><ProgressLink area="nutrition" title={AREAS.nutrition} icon={Utensils} detail={`${sampleCount(data.nutrition.length, 'day')} logged`} /></div>
      <div className={`${panel} overflow-hidden`}><ProgressLink area="sleep" title={AREAS.sleep} icon={Moon} detail={`${sampleCount(data.sleep.length, 'night')} logged`} /></div>
    </div>
    <div className={`${panel} mt-4 divide-y divide-border overflow-hidden`}>
      <ProgressLink area="workouts" title="Workout history" icon={CalendarDays} />
      <ProgressLink area="doctor" title="Summary for my doctor" icon={ClipboardList} />
    </div>
  </>
}

function ProgressTrend({ area, records, today }: { area: keyof typeof AREAS; records: ProgressRecords; today: string }) {
  const data = useMemo(() => progressData(records, { from: '', through: today }), [records, today])
  const { workouts, profile } = records
  return <>
    <BackLink />
    <PageTitle title={AREAS[area]} />
    {area === 'visits' && <VisitsTrend weeks={visitWeeks(workouts, today)} target={profile?.weeklyTarget} />}
    {area === 'strength' && <StrengthTrend workouts={data.visits} unit={data.weightUnit} />}
    {area === 'weight' && <WeightTrend data={data} />}
    {area === 'tape' && <TapeTrend data={data} />}
    {area === 'body-fat' && <FatTrend data={data} />}
    {area === 'nutrition' && <NutritionTrend data={data} />}
    {area === 'sleep' && <SleepTrend data={data} />}
  </>
}
