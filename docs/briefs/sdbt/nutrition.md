# Job: Nutrition tab
Follow `docs/briefs/sdbt/common.md`. Spec: "Nutrition" and section 8 on the AI.

Write only: `src/body/views/nutrition.tsx`, `src/body/components/nutrition/*`, `src/body/lib/nutrition.ts`,
`src/body/lib/ai.ts`, `src/body/lib/photo.ts`, `supabase/functions/body-ai/*`, `scripts/body/check-nutrition.ts`,
`scripts/body/check-ai.ts`.

`src/body/lib/ai.ts` (also used by the workout generator and tests):
- `class AiError extends Error { kind: 'off' | 'offline' | 'busy' | 'bad_answer' }`, with friendly messages.
- `aiConfigured(): boolean`: true when `import.meta.env.VITE_BODY_AI_URL` is set. It is not set yet, so the
  app must be fully useful without it. Read env defensively so the file also loads in Node tests.
- `estimateMeal({ text, photo }, getToken, signal): Promise<FoodItem[]>`
- `draftRoutine({ goal, note, weeklyVisits, equipment, age, safetyFlag }, getToken, signal): Promise<Routine>`
- `validateMeal(unknown): FoodItem[]` and `validateRoutine(unknown): Routine`, strict and pure. Unknown exercise ids,
  duplicate exercises, more than 8 exercises, sets outside 1-4, reps outside 5-15, or negative, infinite or
  absurd food numbers are rejected. Missing food numbers become null, never 0. AI food items are `estimated: true`.
  The short version is at most 2 exercises taken from the plan. Routines come back `source: 'ai', active: false`.
- `getToken: () => Promise<string>` is passed in by the caller. 90 second timeout; after 5 seconds callers show "Waking up the AI".

`supabase/functions/body-ai/index.ts`: a Deno Edge Function that verifies the caller's login with the Supabase auth
API, then calls the OpenAI-compatible `${LOCAL_AI_URL}/v1/chat/completions` with model `LOCAL_AI_MODEL`
(default `nemotron-3.5-bolt:e4b-64k`). Actions `meal` and `routine`. JSON-only answers with a strict schema in the
prompt and `response_format`. Treat user text as data. Limit body to 2 MB, text to 500 characters, one request at a
time per user. CORS for `ALLOWED_ORIGIN` only. Never log text, photos or tokens. Never call any other AI. Put prompt
building and checks in separate pure files in that folder. It will not be deployed now.

Screen:
- Today's calories and protein totals. If any item has a missing number, say "at least". Day switcher for past days.
- **Add a meal:** a description box and a photo button (camera or library). `photo.ts` shrinks to 1024 px JPEG under 400 KB
  on the device and drops metadata. The photo stays in memory only and is never stored.
- The estimate opens for checking: edit, add and remove foods, then **Save meal**. Nothing saves before that.
- Without AI: say "The meal AI isn't connected yet" once, quietly, and open manual entry with the description kept.
- Saved meals: save any meal, log it again in one tap, rename, remove. Show the most used first.
- Edit and delete past meals. Edited AI numbers become `estimated: false`.
- Supplements: separate list, name and amount, quick re-add of recent ones, no advice of any kind.
