# Architecture

## System overview

One Vite build serves both workspaces. The logo switches between them. Addresses under `#/body` open Body. Other routes open Brain. Both use Supabase Auth. Brain and Body use separate data APIs and databases. The live backend is a self-hosted Supabase behind a Cloudflare Tunnel.

```mermaid
flowchart LR
    Host["Vercel"] --> App["SD APPS in the browser"]
    App --> Auth["Supabase Auth"]
    App --> Brain["SDSB"]
    App --> Body["SDBT"]
    Brain --> BrainDB["Brain database"]
    Body --> Local["Body records in IndexedDB"]
    Local <--> BodyDB["Body API and database"]
```

## How a save travels in SDSB

Editing a task or ticking a habit updates the screen at once. Supabase applies the write under the signed-in account's row-level security. If a write fails, Brain reloads the records and displays a save error.

```mermaid
sequenceDiagram
    participant UI as Brain screen
    participant Hook as useBrain
    participant API as Supabase
    UI->>Hook: Edit a task
    Hook-->>UI: Show the edit
    Hook->>API: Save the edit
    alt Saved
        API-->>Hook: Return the saved task
        Hook-->>UI: Show the saved task
    else Save failed
        Hook->>API: Reload records
        Hook-->>UI: Show the save error
    end
```

## How Body syncs

Body commits each edit to IndexedDB for the signed-in account. If sync is configured, it uploads unsent records, then pulls changes after the last saved sync position. It retries after a failure and runs again when the connection returns or the app comes back into view.

```mermaid
sequenceDiagram
    participant UI as Body screen
    participant DB as IndexedDB
    participant Sync as Body sync
    participant API as Body API
    UI->>DB: Save a record
    DB-->>UI: Show the saved record
    Sync->>DB: Read unsent edits
    Sync->>API: Upload the edits
    alt New record or newer timestamp
        API-->>Sync: Save and return the incoming record
    else Equal or older timestamp
        API-->>Sync: Return the existing record
    end
    Sync->>DB: Apply the replies
    Sync->>API: Pull changes since the last sync
    API-->>Sync: Return newer records
    Sync->>DB: Apply changes and save the sync position
```

The newest timestamp wins for the whole record. An equal timestamp keeps the server's existing record. The server caps timestamps that are too far ahead. Deletes sync as timestamped records too. An upload reply leaves any edit made while that upload was in flight queued for the next sync.

## How a reminder is sent

SDSB uses the browser's push subscription and the user's reminder settings. The scheduled job checks once a minute. The function claims each due reminder before sending it. Changing the due time lets the new reminder send. Body has a separate reminder function for workouts, weekly reviews and tape measurements. It requires its own deployment and schedule.

```mermaid
flowchart LR
    Settings["Enable notifications"] --> Devices["Save this device subscription"]
    Clock["Scheduled job"] --> Function["Reminder function"]
    Function --> Due["Find and claim due reminders"]
    Due --> Push["Web Push"]
    Devices --> Push
    Push --> Worker["Service worker shows the reminder"]
    Worker --> Task["Tap to open the task"]
```

## Code map

```mermaid
flowchart TD
    App["src/App.tsx"] --> Brain["src/brain-workspace.tsx"]
    App --> Body["src/body/body-workspace.tsx"]
    Brain --> Views["src/views"]
    Brain --> Hook["src/hooks/use-brain.ts"]
    Hook --> API["src/lib/api.ts"]
    Body --> BodyViews["src/body/views"]
    Body --> Store["src/body/store.tsx"]
    Store --> DB["src/body/db.ts"]
    Body --> Sync["src/body/sync.ts"]
```

| Area | Where to read |
| --- | --- |
| Shared entry, workspace switch and sign-in | [App](../../src/App.tsx), [workspace routing](../../src/lib/workspace.ts), [auth](../../src/hooks/use-auth.ts) |
| SDSB and SDBT stages | [Brain rings](../../src/brain/stage.tsx), [Body stage](../../src/body/stage.tsx) |
| Database and access rules | [Brain migrations](../../supabase/migrations/), [Body schema](../../supabase/body/) |
| Reminders and offline opening | [Functions](../../supabase/functions/), [service worker](../../src/sw.ts), [build config](../../vite.config.ts) |
