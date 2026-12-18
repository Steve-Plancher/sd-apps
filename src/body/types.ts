import type { DayKey } from '@/lib/dates'

/** Everything Body stores. Each kind is a list of records with an id, kept on the device and synced later. */

export type WeightUnit = 'lb' | 'kg'
export type LengthUnit = 'in' | 'cm'
export type GoalKind = 'habit' | 'strength' | 'muscle' | 'fat_loss'

export type Profile = {
  goal: GoalKind
  goalNote: string
  /** Visits per week that count as hitting the goal. */
  weeklyTarget: number
  /** Likely gym days, 0 = Sunday. Only used for reminders, never to mark a miss. */
  likelyDays: number[]
  /** 'HH:MM' */
  likelyTime: string
  birthday: DayKey
  gender: string
  /** Picks the 3D body, the waist instructions and the body-fat formula. */
  bodyModel: 'male' | 'female'
  heightCm: number
  weightUnit: WeightUnit
  lengthUnit: LengthUnit
  /** True when the safety check flagged something, so plans keep the see-a-doctor note. */
  safetyFlag: boolean
  completedAt: string
}

export type RoutineItem = { exerciseId: string; sets: number; reps: number }
export type Routine = {
  name: string
  warmupMinutes: number
  items: RoutineItem[]
  /** The rough-day version. */
  short: { warmupMinutes: number; items: RoutineItem[] }
  source: 'starter' | 'custom' | 'ai'
  /** One routine is active; its workout is what Training offers next. */
  active: boolean
}

export type LoggedSet = {
  id: string
  exerciseId: string
  /** null: bodyweight, or not recorded. */
  weight: number | null
  unit: WeightUnit
  reps: number
  /** Reps left in the tank, 0-5. null: not given, and that's fine. */
  repsLeft: number | null
  at: string
}

export type Workout = {
  routineId: string
  name: string
  /** Local day the visit counts for. */
  date: DayKey
  kind: 'full' | 'short'
  startedAt: string
  /** null while the workout is open. At most one is open. */
  finishedAt: string | null
  warmupDone: boolean
  warmupMinutes: number
  /** Snapshot of the plan, so later routine edits don't rewrite history. */
  items: RoutineItem[]
  sets: LoggedSet[]
  /** One optional tap at the end. */
  feel: 'good' | 'ok' | 'rough' | null
}

export const TAPE_SITES = ['neck', 'chest', 'waist', 'hips', 'arm', 'wrist', 'thigh', 'calf'] as const
export type TapeSite = (typeof TAPE_SITES)[number]
/** Body weight or a tape reading, in the unit it was entered in. */
export type Reading = { site: 'weight' | TapeSite; value: number; unit: WeightUnit | LengthUnit; date: DayKey }

export type Sleep = { date: DayKey; hours: number; quality: 1 | 2 | 3 | 4 | 5 }

/** null means missing: shown as "missing" and never counted as zero. */
export type FoodItem = { name: string; portion: string; calories: number | null; protein: number | null; estimated: boolean }
export type Meal = { name: string; date: DayKey; at: string; items: FoodItem[]; source: 'ai' | 'manual' | 'saved' }
export type SavedMeal = { name: string; items: FoodItem[] }
export type Supplement = { name: string; amount: string; date: DayKey }

export type MissReason = 'tired' | 'work' | 'sick' | 'sore' | 'other'
export type Suggestion = {
  exerciseId: string
  action: 'increase' | 'hold' | 'ease'
  from: number
  to: number
  unit: WeightUnit
  /** Plain-English why, from rules and not AI. */
  why: string
  decision: 'accepted' | 'declined' | null
  decidedAt: string | null
}
/** One per Body week; its id is the Monday it starts on. */
export type Review = {
  weekStart: DayKey
  reason: MissReason | null
  note: string
  /** True once answered or skipped, so it never asks twice. */
  reasonDone: boolean
  suggestions: Suggestion[]
}

export type Records = {
  profile: Profile
  routine: Routine
  workout: Workout
  reading: Reading
  sleep: Sleep
  meal: Meal
  savedMeal: SavedMeal
  supplement: Supplement
  review: Review
}
export type Kind = keyof Records
export const KINDS: Kind[] = ['profile', 'routine', 'workout', 'reading', 'sleep', 'meal', 'savedMeal', 'supplement', 'review']
export type Rec<K extends Kind> = { id: string; updatedAt: string } & Records[K]

/** Muscle groups as the 3D body names them, without left/right. */
export const MUSCLES = {
  chest: 'Chest', shoulders: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms',
  lats: 'Lats', upper_back: 'Upper back', lower_back: 'Lower back', abs: 'Abs',
  glutes: 'Glutes', quads: 'Quads', hamstrings: 'Hamstrings', adductors: 'Inner thighs', calves: 'Calves',
} as const
export type Muscle = keyof typeof MUSCLES
