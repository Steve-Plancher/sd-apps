# Run your own copy

Use Node.js 24, npm and a Supabase project you control. Use a separate project or instance for experiments. See the [licence](../../LICENSE) for copying and hosting terms.

## Set up sign-in and Brain data

1. Get the [SD APPS repository](https://github.com/Steve-Plancher/sd-apps) and open it in a terminal.
2. Apply the [Brain migrations](../../supabase/migrations/) to your Supabase project in filename order. They create the tables, functions and access policies.
3. Disable public sign-ups in Supabase Auth. Create your test user in Authentication. For email-link sign-in, set the site URL and allow redirects to the local and hosted app URLs you use.
4. Get your project's URL and publishable key from Supabase.

## Run locally

```sh
npm ci
cp .env.example .env.local
```

Replace the values in `.env.local` with your own. Clear optional values you are leaving out.

| Variable | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | The URL of your Supabase project or instance |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Its browser publishable key |
| `VITE_VAPID_PUBLIC_KEY` | Your Web Push public key, if you set up reminders |
| `VITE_BODY_API_URL` | Your Body API URL, if you set up Body sync |
| `VITE_BODY_AI_URL` | Your Body AI function URL, if you set up the optional drafts |

Vite includes these values in the browser build. Keep service keys, private push keys and scheduler secrets in your backend's secret store.

Run `npm run dev` and open [localhost on port 5173](http://localhost:5173). Sign in and tap the logo to open Body. Work through the first-run setup to start logging. For offline and notification checks, run `npm run build` and then `npm run preview`. The development server skips service worker registration.

## Add Body sync

Body works with device storage after sign-in. For sync and sharing, provision a separate Body database and a PostgREST API that accepts the same Supabase Auth tokens. Apply the [numbered Body schema files](../../supabase/body/) in order and set `VITE_BODY_API_URL`. The Body setup assumes an instance where you can provision a separate database and API. For device-only Body, leave the API URL empty.

## Enable reminders

1. Generate a VAPID key pair and a shared random scheduler secret. Put the public VAPID key in `VITE_VAPID_PUBLIC_KEY`. Set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `CRON_SECRET` in the Edge Function's secrets.
2. Deploy [`send-reminders`](../../supabase/functions/send-reminders/) using the [checked-in function config](../../supabase/config.toml). In Supabase, use Vault for the scheduler's copy of the same secret.
3. Use Supabase Cron and its HTTP request support to send a POST to the function every minute. Put the secret in the `x-cron-secret` header. Open SDSB Settings, allow notifications and send a test notification.
4. For Body reminders, deploy [`body-reminders`](../../supabase/functions/body-reminders/) separately. Give it its own scheduler secret and run it every five minutes. Enable reminders for the device in Body Settings.

## Deploy and install

Import your copy in Vercel as a Vite project. Add the same browser environment variables, using your own backend. Deploy and set the hosted URL in Supabase Auth. With a connected GitHub project, set the production branch to `main` for automatic deploys.

On iPhone, open the deployed app in Safari, choose SDSB or SDBT, then use **Share → Add to Home Screen**. On Android, use **Install app** from the browser menu. Open the installed app before enabling iPhone notifications.
