# Troubleshooting

| Problem | What to check |
| --- | --- |
| Can't sign in | Confirm your user exists in the Supabase project configured in the build. For an email link, check that the app URL is allowed in Supabase Auth. |
| Environment changes don't show | Restart the development server after editing `.env.local`. Rebuild and redeploy for a hosted build. |
| Body says records are on this device only | Set your own `VITE_BODY_API_URL` and rebuild if you want sync. |
| Body is waiting to sync | Check the connection and the Body API configuration. Reopen Body while online with the same account. Look at the status in Body Settings. |
| Body won't reopen offline | Open a production build online and let its service worker finish caching. Sign in with Remember this device. Exercise videos and stills need a connection. |
| iPhone never asks to allow notifications | Open the Home Screen app and enable notifications there. |
| SDSB sends no reminders | Check permission and the test notification in Settings. Check the scheduled job, Edge Function logs and matching scheduler secret in your own backend. |
| Body reminders never arrive | Check that your Body reminder function and schedule are deployed and enabled for this device. |
| A phone shows an old version | Fully close the app and reopen it while online. Check the version and commit at the bottom of Settings. |
| A backup won't restore | Use a JSON backup downloaded from Body Settings. Restore merges records by timestamp. It doesn't bring progress photos back. |

See [setup](setup.md) for configuration and [data and privacy](data-and-privacy.md) for what backup and sync cover.
