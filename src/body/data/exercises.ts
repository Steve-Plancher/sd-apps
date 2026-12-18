import type { Muscle } from '@/body/types'

export type Equipment = 'machine' | 'cable' | 'dumbbell' | 'barbell' | 'bodyweight'
export type Exercise = {
  id: string
  name: string
  equipment: Equipment
  /** Lit bright on the 3D body. */
  main: Muscle[]
  /** Lit dimmer. */
  helpers: Muscle[]
  /** A well-established first pick for its main muscle. These are listed first. */
  firstChoice: boolean
  /** Smallest usual jump in lb. 0: no added weight. */
  stepLb: number
  /** Its number in the wger library, where the media comes from. */
  wgerId: number
  steps: string[]
}

/** The checked list. Routines, the 3D body and the AI can only use exercises from here. */
export const EXERCISES: Exercise[] = [
  {
    id: 'leg-press', name: 'Leg press', equipment: 'machine', main: ['quads', 'glutes'], helpers: ['hamstrings', 'adductors', 'calves'],
    firstChoice: true, stepLb: 10, wgerId: 371,
    steps: [
      'Sit with your back and hips flat against the pad, feet shoulder-width on the plate.',
      'Lower until your knees are bent about 90 degrees, hips still on the pad.',
      'Push through your whole foot. Stop just before your knees lock.',
    ],
  },
  {
    id: 'chest-press', name: 'Seated chest press', equipment: 'machine', main: ['chest'], helpers: ['shoulders', 'triceps'],
    firstChoice: true, stepLb: 5, wgerId: 379,
    steps: [
      'Set the seat so the handles line up with the middle of your chest.',
      'Keep your shoulder blades back against the pad and press forward.',
      'Return slowly until you feel a light stretch across your chest.',
    ],
  },
  {
    id: 'cable-row', name: 'Seated cable row', equipment: 'cable', main: ['lats', 'upper_back'], helpers: ['biceps', 'lower_back', 'forearms'],
    firstChoice: true, stepLb: 5, wgerId: 1117,
    steps: [
      'Sit tall with a slight bend in your knees and your arms straight.',
      'Pull the handle to your belly button, squeezing your shoulder blades together.',
      'Let it return slowly without rounding your back.',
    ],
  },
  {
    id: 'seated-leg-curl', name: 'Seated leg curl', equipment: 'machine', main: ['hamstrings'], helpers: ['calves'],
    firstChoice: true, stepLb: 5, wgerId: 366,
    steps: [
      'Line your knees up with the machine’s pivot and lock the thigh pad down.',
      'Pull your heels down and back as far as is comfortable.',
      'Return slowly until your legs are almost straight.',
    ],
  },
  {
    id: 'lat-pulldown', name: 'Lat pulldown', equipment: 'cable', main: ['lats'], helpers: ['biceps', 'upper_back'],
    firstChoice: true, stepLb: 5, wgerId: 355,
    steps: [
      'Set the knee pad snug and hold the bar a little wider than your shoulders.',
      'Pull the bar to your upper chest, driving your elbows down.',
      'Let it rise slowly until your arms are straight.',
    ],
  },
  {
    id: 'shoulder-press', name: 'Machine shoulder press', equipment: 'machine', main: ['shoulders'], helpers: ['triceps'],
    firstChoice: true, stepLb: 5, wgerId: 543,
    steps: [
      'Set the seat so the handles start at shoulder height.',
      'Press up without shrugging or arching your back.',
      'Lower slowly to shoulder height.',
    ],
  },
  {
    id: 'leg-extension', name: 'Leg extension', equipment: 'machine', main: ['quads'], helpers: [],
    firstChoice: true, stepLb: 5, wgerId: 369,
    steps: [
      'Line your knees up with the pivot and rest the pad just above your feet.',
      'Straighten your legs smoothly, without kicking.',
      'Lower slowly to the start.',
    ],
  },
  {
    id: 'lying-leg-curl', name: 'Lying leg curl', equipment: 'machine', main: ['hamstrings'], helpers: ['calves'],
    firstChoice: false, stepLb: 5, wgerId: 365,
    steps: [
      'Lie face down with your knees just past the bench edge.',
      'Curl your heels toward your glutes, keeping your hips down.',
      'Lower slowly until your legs are almost straight.',
    ],
  },
  {
    id: 'machine-row', name: 'Seated row machine', equipment: 'machine', main: ['upper_back', 'lats'], helpers: ['biceps'],
    firstChoice: false, stepLb: 5, wgerId: 1725,
    steps: [
      'Set the chest pad so you can just reach the handles.',
      'Pull back, squeezing your shoulder blades together.',
      'Reach forward slowly without your chest leaving the pad.',
    ],
  },
  {
    id: 'hip-abduction', name: 'Hip abduction machine', equipment: 'machine', main: ['glutes'], helpers: [],
    firstChoice: false, stepLb: 5, wgerId: 1748,
    steps: [
      'Sit tall with the pads on the outside of your knees.',
      'Push your knees apart smoothly.',
      'Come back slowly without letting the weights slam.',
    ],
  },
  {
    id: 'hip-adduction', name: 'Hip adduction machine', equipment: 'machine', main: ['adductors'], helpers: [],
    firstChoice: true, stepLb: 5, wgerId: 12,
    steps: [
      'Sit tall with the pads on the inside of your knees.',
      'Squeeze your knees together.',
      'Open slowly to a comfortable stretch.',
    ],
  },
  {
    id: 'seated-calf-raise', name: 'Seated calf raise', equipment: 'machine', main: ['calves'], helpers: [],
    firstChoice: false, stepLb: 5, wgerId: 590,
    steps: [
      'Place the balls of your feet on the platform with the pad on your thighs.',
      'Let your heels drop to a light stretch.',
      'Rise as high as you can, pause, then lower slowly.',
    ],
  },
  {
    id: 'standing-calf-raise', name: 'Standing calf raise', equipment: 'machine', main: ['calves'], helpers: [],
    firstChoice: true, stepLb: 10, wgerId: 622,
    steps: [
      'Stand with the balls of your feet on the platform, knees nearly straight.',
      'Let your heels drop to a light stretch.',
      'Rise as high as you can, pause, then lower slowly.',
    ],
  },
  {
    id: 'hack-squat', name: 'Hack squat machine', equipment: 'machine', main: ['quads', 'glutes'], helpers: ['adductors', 'hamstrings'],
    firstChoice: false, stepLb: 10, wgerId: 1414,
    steps: [
      'Set your shoulders and back against the pads, feet shoulder-width.',
      'Lower under control as far as you can with your heels down.',
      'Push back up without locking your knees.',
    ],
  },
  {
    id: 'incline-machine-press', name: 'Incline machine press', equipment: 'machine', main: ['chest', 'shoulders'], helpers: ['triceps'],
    firstChoice: false, stepLb: 5, wgerId: 1773,
    steps: [
      'Set the seat so the handles line up with your upper chest.',
      'Press up and forward with your shoulder blades back.',
      'Lower slowly to a light stretch.',
    ],
  },
  {
    id: 'pec-deck', name: 'Chest fly machine', equipment: 'machine', main: ['chest'], helpers: ['shoulders'],
    firstChoice: false, stepLb: 5, wgerId: 135,
    steps: [
      'Sit with your back flat and elbows slightly bent at chest height.',
      'Bring the handles together in a wide arc.',
      'Open slowly to a light stretch.',
    ],
  },
  {
    id: 'rear-delt-machine', name: 'Reverse fly machine', equipment: 'machine', main: ['shoulders', 'upper_back'], helpers: [],
    firstChoice: false, stepLb: 5, wgerId: 1775,
    steps: [
      'Sit facing the pad with the handles at shoulder height.',
      'Open your arms out and back with elbows slightly bent.',
      'Return slowly without letting the weights touch.',
    ],
  },
  {
    id: 'lateral-raise-machine', name: 'Lateral raise machine', equipment: 'machine', main: ['shoulders'], helpers: [],
    firstChoice: false, stepLb: 5, wgerId: 1744,
    steps: [
      'Sit tall with your arms against the pads.',
      'Raise your elbows out to shoulder height.',
      'Lower slowly.',
    ],
  },
  {
    id: 'assisted-pull-up', name: 'Assisted pull-up machine', equipment: 'machine', main: ['lats'], helpers: ['biceps', 'upper_back'],
    firstChoice: false, stepLb: 5, wgerId: 477,
    steps: [
      'Choose an assist weight; more weight makes this one easier.',
      'Pull until your chin reaches the bar.',
      'Lower slowly until your arms are straight.',
    ],
  },
  {
    id: 'cable-fly', name: 'Cable chest fly', equipment: 'cable', main: ['chest'], helpers: ['shoulders'],
    firstChoice: false, stepLb: 5, wgerId: 1922,
    steps: [
      'Set the pulleys at chest height with your elbows slightly bent.',
      'Bring your hands together in front of your chest.',
      'Open slowly to a light stretch.',
    ],
  },
  {
    id: 'triceps-pushdown', name: 'Triceps rope pushdown', equipment: 'cable', main: ['triceps'], helpers: [],
    firstChoice: true, stepLb: 5, wgerId: 1900,
    steps: [
      'Stand tall with your elbows tucked at your sides.',
      'Push the rope down until your arms are straight.',
      'Return slowly, keeping your elbows still.',
    ],
  },
  {
    id: 'cable-curl', name: 'Cable biceps curl', equipment: 'cable', main: ['biceps'], helpers: ['forearms'],
    firstChoice: true, stepLb: 5, wgerId: 95,
    steps: [
      'Stand tall with your elbows at your sides, palms up.',
      'Curl the bar to your shoulders without swinging.',
      'Lower slowly until your arms are straight.',
    ],
  },
  {
    id: 'face-pull', name: 'Face pull', equipment: 'cable', main: ['shoulders', 'upper_back'], helpers: [],
    firstChoice: false, stepLb: 5, wgerId: 222,
    steps: [
      'Set the rope at about eye height.',
      'Pull toward your face, hands apart and elbows high.',
      'Return slowly with control.',
    ],
  },
  {
    id: 'straight-arm-pulldown', name: 'Straight-arm pulldown', equipment: 'cable', main: ['lats'], helpers: ['triceps', 'abs'],
    firstChoice: false, stepLb: 5, wgerId: 1726,
    steps: [
      'Stand a step back with your arms nearly straight at shoulder height.',
      'Pull the bar down to your thighs.',
      'Let it rise slowly.',
    ],
  },
  {
    id: 'pallof-press', name: 'Pallof press', equipment: 'cable', main: ['abs'], helpers: ['shoulders'],
    firstChoice: false, stepLb: 5, wgerId: 1194,
    steps: [
      'Stand side-on to the cable and hold the handle at your chest.',
      'Press it straight out without letting your body twist.',
      'Hold a second, then bring it back. Do both sides.',
    ],
  },
  {
    id: 'overhead-cable-extension', name: 'Overhead cable extension', equipment: 'cable', main: ['triceps'], helpers: [],
    firstChoice: false, stepLb: 5, wgerId: 1513,
    steps: [
      'Face away from the cable with the rope behind your head.',
      'Straighten your arms overhead, keeping your elbows in.',
      'Bend slowly to a light stretch.',
    ],
  },
  {
    id: 'dumbbell-bench', name: 'Dumbbell bench press', equipment: 'dumbbell', main: ['chest'], helpers: ['shoulders', 'triceps'],
    firstChoice: true, stepLb: 5, wgerId: 75,
    steps: [
      'Lie back with the dumbbells at chest level and feet flat.',
      'Press up until your arms are nearly straight.',
      'Lower slowly to chest level.',
    ],
  },
  {
    id: 'incline-dumbbell-press', name: 'Incline dumbbell press', equipment: 'dumbbell', main: ['chest', 'shoulders'], helpers: ['triceps'],
    firstChoice: false, stepLb: 5, wgerId: 537,
    steps: [
      'Set the bench to a low incline, dumbbells at your upper chest.',
      'Press up until your arms are nearly straight.',
      'Lower slowly.',
    ],
  },
  {
    id: 'one-arm-row', name: 'One-arm dumbbell row', equipment: 'dumbbell', main: ['lats', 'upper_back'], helpers: ['biceps', 'lower_back'],
    firstChoice: true, stepLb: 5, wgerId: 81,
    steps: [
      'Rest one hand and knee on the bench with your back flat.',
      'Pull the dumbbell to your hip.',
      'Lower slowly until your arm is straight. Do both sides.',
    ],
  },
  {
    id: 'dumbbell-shoulder-press', name: 'Dumbbell shoulder press', equipment: 'dumbbell', main: ['shoulders'], helpers: ['triceps'],
    firstChoice: false, stepLb: 5, wgerId: 567,
    steps: [
      'Sit tall with the dumbbells at shoulder height.',
      'Press up without arching your back.',
      'Lower slowly to shoulder height.',
    ],
  },
  {
    id: 'lateral-raise', name: 'Dumbbell lateral raise', equipment: 'dumbbell', main: ['shoulders'], helpers: [],
    firstChoice: true, stepLb: 5, wgerId: 348,
    steps: [
      'Stand tall with a light dumbbell in each hand.',
      'Raise your arms out to shoulder height, elbows slightly bent.',
      'Lower slowly.',
    ],
  },
  {
    id: 'dumbbell-curl', name: 'Dumbbell biceps curl', equipment: 'dumbbell', main: ['biceps'], helpers: ['forearms'],
    firstChoice: false, stepLb: 5, wgerId: 92,
    steps: [
      'Stand tall with your elbows at your sides.',
      'Curl the weights up without swinging.',
      'Lower slowly until your arms are straight.',
    ],
  },
  {
    id: 'hammer-curl', name: 'Hammer curl', equipment: 'dumbbell', main: ['biceps', 'forearms'], helpers: [],
    firstChoice: true, stepLb: 5, wgerId: 272,
    steps: [
      'Hold the dumbbells with your palms facing each other.',
      'Curl up without moving your elbows.',
      'Lower slowly.',
    ],
  },
  {
    id: 'goblet-squat', name: 'Goblet squat', equipment: 'dumbbell', main: ['quads', 'glutes'], helpers: ['adductors', 'abs'],
    firstChoice: true, stepLb: 5, wgerId: 203,
    steps: [
      'Hold one dumbbell at your chest, feet shoulder-width.',
      'Sit down between your knees with your heels on the floor.',
      'Stand up by pushing through your whole foot.',
    ],
  },
  {
    id: 'split-squat', name: 'Bulgarian split squat', equipment: 'dumbbell', main: ['quads', 'glutes'], helpers: ['hamstrings', 'adductors'],
    firstChoice: false, stepLb: 5, wgerId: 1706,
    steps: [
      'Rest your back foot on a bench and step the other foot forward.',
      'Lower straight down until your front thigh is near level.',
      'Push up through your front foot. Do both sides.',
    ],
  },
  {
    id: 'walking-lunge', name: 'Dumbbell walking lunge', equipment: 'dumbbell', main: ['quads', 'glutes'], helpers: ['hamstrings', 'adductors'],
    firstChoice: false, stepLb: 5, wgerId: 206,
    steps: [
      'Stand tall with a dumbbell in each hand.',
      'Step forward and lower your back knee toward the floor.',
      'Push through your front foot into the next step.',
    ],
  },
  {
    id: 'romanian-deadlift', name: 'Romanian deadlift', equipment: 'dumbbell', main: ['hamstrings', 'glutes'], helpers: ['lower_back', 'forearms'],
    firstChoice: true, stepLb: 5, wgerId: 507,
    steps: [
      'Stand tall with a dumbbell in each hand, knees slightly bent.',
      'Push your hips back and slide the weights down your thighs, back flat.',
      'Stop at a hamstring stretch, then drive your hips forward.',
    ],
  },
  {
    id: 'hip-thrust', name: 'Hip thrust', equipment: 'barbell', main: ['glutes'], helpers: ['hamstrings'],
    firstChoice: true, stepLb: 10, wgerId: 294,
    steps: [
      'Rest your upper back on a bench with the bar over your hips.',
      'Drive your hips up until your body is level.',
      'Pause and squeeze, then lower slowly.',
    ],
  },
  {
    id: 'squat', name: 'Barbell squat', equipment: 'barbell', main: ['quads', 'glutes'], helpers: ['adductors', 'lower_back', 'hamstrings'],
    firstChoice: true, stepLb: 5, wgerId: 615,
    steps: [
      'Rest the bar on your upper back, feet shoulder-width, safety bars set.',
      'Sit down with your chest up and heels on the floor.',
      'Stand up by pushing through your whole foot.',
    ],
  },
  {
    id: 'bench-press', name: 'Barbell bench press', equipment: 'barbell', main: ['chest'], helpers: ['shoulders', 'triceps'],
    firstChoice: true, stepLb: 5, wgerId: 73,
    steps: [
      'Lie back with your eyes under the bar and feet flat. Use a spotter or safety bars.',
      'Lower the bar to your mid-chest.',
      'Press up until your arms are straight.',
    ],
  },
  {
    id: 'deadlift', name: 'Deadlift', equipment: 'barbell', main: ['glutes', 'hamstrings', 'lower_back'], helpers: ['quads', 'upper_back', 'forearms', 'lats'],
    firstChoice: false, stepLb: 10, wgerId: 184,
    steps: [
      'Stand with the bar over the middle of your feet and grip it outside your knees.',
      'Flatten your back and push the floor away.',
      'Stand tall, then lower with your hips going back first.',
    ],
  },
  {
    id: 'back-extension', name: 'Back extension', equipment: 'bodyweight', main: ['lower_back'], helpers: ['glutes', 'hamstrings'],
    firstChoice: true, stepLb: 5, wgerId: 301,
    steps: [
      'Set the pad just below your hips with your feet secure.',
      'Lower your chest with a flat back.',
      'Rise until your body is straight, no further.',
    ],
  },
  {
    id: 'plank', name: 'Plank', equipment: 'bodyweight', main: ['abs'], helpers: ['shoulders', 'glutes'],
    firstChoice: true, stepLb: 0, wgerId: 458,
    steps: [
      'Rest on your forearms and toes, elbows under your shoulders.',
      'Keep a straight line from head to heels.',
      'Breathe steadily. Count each rep as 5 seconds held.',
    ],
  },
  {
    id: 'crunch', name: 'Crunch', equipment: 'bodyweight', main: ['abs'], helpers: [],
    firstChoice: false, stepLb: 0, wgerId: 167,
    steps: [
      'Lie on your back with your knees bent.',
      'Curl your shoulders off the floor toward your knees.',
      'Lower slowly without pulling on your neck.',
    ],
  },
]

export const EXERCISE_BY_ID: Readonly<Record<string, Exercise | undefined>> = Object.fromEntries(
  EXERCISES.map((e) => [e.id, e]),
)

/** Exercises that train a muscle: main movers first, first choices on top. */
export function exercisesFor(muscle: Muscle): Exercise[] {
  const rank = (e: Exercise) => (e.main.includes(muscle) ? 0 : 2) + (e.firstChoice ? 0 : 1)
  return EXERCISES.filter((e) => e.main.includes(muscle) || e.helpers.includes(muscle)).sort((a, b) => rank(a) - rank(b))
}
