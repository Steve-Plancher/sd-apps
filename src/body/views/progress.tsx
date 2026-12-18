import { CalendarDays, ClipboardList, Dumbbell, Moon, Percent, Ruler, Scale, Utensils } from 'lucide-react'
import { useMemo, useState, useSyncExternalStore } from 'react'
import { DoctorSummary } from '@/body/components/progress/doctor'
import { WeeklyReview } from '@/body/components/progress/review'
import { TimeTravel } from '@/body/components/progress/time-travel'
import { FatTrend, NutritionTrend, SleepTrend, StrengthTrend, TapeTrend, VisitBars, VisitsTrend, WeightTrend } from '@/body/components/progress/trends'
import { BackLink, focus, panel, ProgressLink, sparse } from '@/body/components/progress/ui'
import { WorkoutDetail, WorkoutHistory } from '@/body/components/progress/workouts'
import { reviewReady, welcomeBack } from '@/body/lib/coach'
import { fatRange, progressData, sampleCount, strengthVisits, visitWeeks, type DateRange, type ProgressRecords } from '@/body/lib/progress'
import { tidy } from '@/body/lib/units'
import { addDays, ageOn } from '@/body/lib/week'
import { bodyHrefTo } from '@/body/router'
import { subscribeToLocalTime, useLocalDay, useProfile, useRecords } from '@/body/store'
import { PageTitle } from '@/body/shell'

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
  const today = useLocalDay()

  if (id === 'workouts') return <WorkoutHistory workouts={workouts} range={range} setRange={setRange} today={today} />
  if (id?.startsWith('workout:')) {
    const workoutId = id.slice('workout:'.length)
    return <WorkoutDetail key={workoutId} workout={workouts.find((w) => w.id === workoutId)} today={today} />
  }
  if (id === 'doctor') return <DoctorSummary records={records} today={today} />
  if (id && Object.hasOwn(AREAS, id)) return <ProgressTrend key={id} area={id as keyof typeof AREAS} records={records} today={today} />
  return <ProgressOverview records={records} today={today} />
}

const currentReviewWeek = () => reviewReady(new Date()).weekStart

function ProgressOverview({ records, today }: { records: ProgressRecords; today: string }) {
  const reviewWeek = useSyncExternalStore(subscribeToLocalTime, currentReviewWeek)
  const now = new Date()
  const { workouts, profile } = records
  const data = useMemo(() => progressData(records, { from: '', through: today }, today), [records, today])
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
    <PageTitle window="tall" title="Progress" />
    <TimeTravel workouts={workouts} readings={records.readings} profile={profile} today={today} />
    <WeeklyReview key={reviewWeek} workouts={workouts} profile={profile} now={now} />
    {recentVisit && welcomeBack(workouts, now) && <p className="glass mb-3 rounded-full px-5 py-3 text-[15px] font-semibold text-ink">Welcome back. That visit counts.</p>}
    <a href={bodyHrefTo('progress', 'visits')} className={`${panel} ${focus} mb-3 block p-5`}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-semibold tracking-tight text-ink">Visits this week</h2>
          <p className="mt-1 text-[46px] leading-none font-light tracking-[-0.05em] text-ink tabular-nums">{visits}{target ? <span className="text-ink-muted"> of {target}</span> : ''}</p>
          <p className="mt-2 text-[14px] text-ink-secondary">{current.full} full, {current.short} short</p>
        </div>
        <div className="w-[46%] max-w-56">
          <VisitBars weeks={weeks} target={target} compact />
          <p className="mt-1.5 text-right text-[13px] text-ink-muted">Last 8 weeks</p>
        </div>
      </div>
      <span className="sr-only">{weeks.map((week) => sampleCount(week.full + week.short, 'visit')).join(', ')} in order from oldest to newest.</span>
    </a>
    <div className={`${panel} p-1.5`}>
      <ProgressLink area="strength" title={AREAS.strength} icon={Dumbbell} detail={trained ? sampleCount(trained, 'exercise') + ' logged' : sparse} />
      <ProgressLink area="weight" title={AREAS.weight} icon={Scale} detail={weight ? `Latest ${tidy(weight.value)} ${data.weightUnit}` : sparse} values={data.weight.map((p) => p.average)} />
      <ProgressLink area="tape" title={AREAS.tape} icon={Ruler} detail={tape ? `${sampleCount(tape, 'site')} measured` : sparse} />
      {(!profile || ageOn(profile.birthday, today) >= 18) && <ProgressLink area="body-fat" title={AREAS['body-fat']} icon={Percent} detail={fat ? fatRange(fat.low, fat.high) : sparse} />}
      <ProgressLink area="nutrition" title={AREAS.nutrition} icon={Utensils} detail={`${sampleCount(data.nutrition.length, 'day')} logged`} />
      <ProgressLink area="sleep" title={AREAS.sleep} icon={Moon} detail={`${sampleCount(data.sleep.length, 'night')} logged`} values={data.sleep.map((p) => p.hours)} />
    </div>
    <div className={`${panel} mt-3 p-1.5`}>
      <ProgressLink area="workouts" title="Workout history" icon={CalendarDays} />
      <ProgressLink area="doctor" title="Summary for my doctor" icon={ClipboardList} />
    </div>
  </>
}

function ProgressTrend({ area, records, today }: { area: keyof typeof AREAS; records: ProgressRecords; today: string }) {
  const data = useMemo(() => progressData(records, { from: '', through: today }, today), [records, today])
  const { workouts, profile } = records
  return <>
    <BackLink />
    <PageTitle window="window" title={AREAS[area]} />
    {area === 'visits' && <VisitsTrend weeks={visitWeeks(workouts, today)} target={profile?.weeklyTarget} />}
    {area === 'strength' && <StrengthTrend workouts={data.visits} unit={data.weightUnit} />}
    {area === 'weight' && <WeightTrend data={data} />}
    {area === 'tape' && <TapeTrend data={data} />}
    {area === 'body-fat' && <FatTrend data={data} />}
    {area === 'nutrition' && <NutritionTrend data={data} />}
    {area === 'sleep' && <SleepTrend data={data} />}
  </>
}
