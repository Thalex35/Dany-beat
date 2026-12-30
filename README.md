# Dany Beats

Dany Beats is a full-stack beat catalogue and producer platform. Visitors can discover and preview instrumentals, explore licensing details, and contact the producer about a purchase. The producer can manage the catalogue and review engagement through a protected admin area.

Online payments are not enabled. Purchase inquiries are handled through WhatsApp.

## Features

- Responsive public pages for the home page, beat catalogue, beat details, about, and contact.
- Catalogue search and filters for beat discovery.
- Audio previews for uploaded beats and YouTube-backed tracks.
- A shared player with controls that remains available while navigating between pages.
- Supabase authentication, user profiles, likes, and comments.
- Beat licensing and cart requests, with purchase inquiries directed to WhatsApp.
- Admin tools for beats, users, comments, and site settings.
- Engagement analytics for catalogue views, playback, and user interactions.
- Supabase Row Level Security and migrations for application data.
- Installable Progressive Web App with a centered installation dialog, a seven-day reminder
  after dismissal, and a persistent install action in the site menu.
- Media Session controls for supported audio players and browsers.

### PWA and background playback

The web app manifest and install icons are in `public/manifest.json` and `public/icons/`.
`public/sw.js` caches same-origin static assets only; Supabase APIs and signed audio files
remain network requests. Installation requires HTTPS in production (or `localhost`).
On iPhone and iPad, the dialog explains how to add the site from Safari's Share menu; browsers
without a native install prompt receive manual installation guidance.

The shared player publishes track metadata and playback, seek, and queue actions through the
Media Session API where the browser supports them. Browser and operating-system policies still
determine whether playback continues while the app is in the background. YouTube-backed tracks
may be suspended by their embedded player or by mobile browser restrictions. On iPhone and
iPad, install from the browser's share menu using “Add to Home Screen”.

Uploaded previews use one persistent, DOM-mounted HTML audio element in the root-level shared
player. Client-side route changes do not replace the player or pause audio. Visibility changes
and page lifecycle events synchronize the displayed playback state without requesting a pause.
Start playback from a user interaction while the page is active; catalogue and beat-detail
previews are prepared ahead of playback when possible so mobile browsers can honor their
user-activation requirements. On supported browsers,
native HTML audio and Media Session may continue playback and expose lock-screen controls, but
the browser, operating system, power-saving settings, network, and device can still suspend or
terminate background work. This behavior must be verified on physical devices.

YouTube-backed beats use the YouTube iframe player only when no uploaded preview is available.
The embed has separate browser and YouTube background-playback restrictions, so continuous
screen-off playback and lock-screen controls are not guaranteed for those tracks.

## Stack

- React 19, TypeScript, and TanStack Start/Router
- Tailwind CSS 4
- Supabase Auth, PostgreSQL, Storage, and Realtime
- Vite and Nitro; the Vite configuration uses the Cloudflare module preset by default
- Vitest for unit tests

## Requirements

- Node.js 20 or 22
- npm
- A Supabase project with the project's migrations applied

## Local Development

```sh
git clone https://github.com/Thalex35/Dany-beat.git
cd Dany-beat
npm ci
```

Create a local environment file such as `.env.local` and configure the Supabase URL and publishable key. The browser client accepts the `VITE_` aliases; server-side authentication middleware reads the server variable names.

```dotenv
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_PUBLISHABLE_KEY=<publishable-key>
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
```

`SUPABASE_SERVICE_ROLE_KEY` is only for trusted server-side operations that require elevated access. Never prefix it with `VITE_` or expose it to the browser.

Apply pending database migrations using the Supabase CLI after linking the project:

```sh
supabase link --project-ref <project-ref>
supabase db push
```

Start the development server:

```sh
npm run dev
```

## Scripts

| Command           | Description                          |
| ----------------- | ------------------------------------ |
| `npm run dev`     | Start the Vite development server    |
| `npm run build`   | Build the application for production |
| `npm run preview` | Preview the production build locally |
| `npm test`        | Run the Vitest test suite            |
| `npm run lint`    | Run ESLint                           |
| `npm run format`  | Format files with Prettier           |

## Routes

| Route          | Description                          |
| -------------- | ------------------------------------ |
| `/`            | Home page and featured beats         |
| `/beats`       | Public beat catalogue                |
| `/beats/:slug` | Beat details, playback, and comments |
| `/about`       | Producer information                 |
| `/contact`     | Contact options                      |
| `/auth`        | Sign in and account access           |
| `/profile`     | Authenticated user profile           |
| `/admin`       | Protected administration area        |

Admin sections include beat management, users, comments, settings, and cart requests.

## Supabase

Database schema changes are maintained in `supabase/migrations/`. Storage buckets, authentication, authorization policies, and the Edge Function are configured in the `supabase/` directory. Review the migrations and environment configuration for the target Supabase project before deploying.

The publishable key is intended for client use with the project's Row Level Security policies. Privileged service-role credentials must remain server-side.

### Web Push notifications

The push feature asks signed-in users for permission only after they click **Activer les
notifications**. Each browser/device stores its own authenticated subscription. The profile
settings enable or remove the current device; the database sends notifications for published
beats, replies to a user's comment, and likes on another user's comment. Draft saves and edits
do not create beat-publication notifications. The notification icon and badge both use the
existing square DANY BEATS app icon at `/icons/app-icon-192-v2.png`.

The notification outbox, RLS policies, comment likes, event triggers, delivery records, and
bounded database retry job are in
`supabase/migrations/20261230000000_web_push_notifications.sql`. The migration enables
Supabase `pg_net` and `pg_cron`; `pg_cron` retries an unprocessed dispatch or failed device
delivery, while the Edge Function records each device result and removes endpoints rejected
as expired by the push service. Event and per-device keys prevent duplicate notifications.

#### Configure and deploy

1. Generate a VAPID key pair locally. Keep the private key in a password manager or secret
   store; never put it in a `VITE_` variable or commit it.

   ```sh
   npx --yes web-push@3.6.7 generate-vapid-keys --json
   ```

2. Generate a separate high-entropy webhook secret:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
   ```

3. Configure the Supabase Edge Function secrets (replace each placeholder with the generated
   value; `VAPID_SUBJECT` must be a valid `mailto:` or HTTPS contact URI):

   ```sh
   supabase secrets set --project-ref nmazlkadzwbqucnxqixg PUSH_EVENT_WEBHOOK_SECRET=YOUR_WEBHOOK_SECRET VAPID_PUBLIC_KEY=YOUR_VAPID_PUBLIC_KEY VAPID_PRIVATE_KEY=YOUR_VAPID_PRIVATE_KEY VAPID_SUBJECT=mailto:YOUR_EMAIL_ADDRESS PUSH_SITE_URL=https://dany-beat.vercel.app
   ```

   Supabase supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Do not
   expose or add the service-role key to frontend environment variables.

4. Store the **same** webhook secret in Supabase Vault under the exact name the database
   trigger reads. Run this once in the Supabase SQL Editor; do not commit or share the
   substituted secret:

   ```sql
   select vault.create_secret('YOUR_WEBHOOK_SECRET', 'push_event_webhook_secret', 'DB to push-dispatch authentication');
   ```

5. Link the project and apply the migration:

   ```sh
   supabase link --project-ref nmazlkadzwbqucnxqixg
   supabase db push
   ```

6. Deploy the dispatcher. It intentionally has JWT verification disabled because requests
   originate from the database; it authenticates every request with the secret header stored
   above. Do not remove that check or expose the endpoint secret.

   ```sh
   supabase functions deploy push-dispatch --project-ref nmazlkadzwbqucnxqixg --no-verify-jwt
   ```

7. Set only the VAPID **public** key in the frontend build environment and rebuild/redeploy
   the site. For local development, add it to `.env.local`:

   ```dotenv
   VITE_VAPID_PUBLIC_KEY=YOUR_VAPID_PUBLIC_KEY
   ```

   Add the same variable in the Vercel project's environment settings for each deployment
   environment. The production site must be served over HTTPS.

#### Verify the feature

- Sign in with a test account in a supported browser, open the site, and click the explicit
  notification opt-in button. Confirm the browser's native permission prompt appears only
  after that click and the profile shows the current device as enabled.
- Publish a test beat (do not merely save a draft or edit an existing published beat); verify
  one notification arrives with the official DANY BEATS icon and opens that beat.
- From a second test account, reply to the first account's comment and like that comment.
  Verify the owner receives the two relevant notifications, the actor receives neither, and
  clicking each notification opens the beat/comment. Repeating an already-recorded event
  must not create another delivery.
- Enable notifications in another browser/device for the same account to verify independent
  subscriptions. Disable each device from its profile settings and confirm it stops receiving
  new notifications.
- Check the Supabase `push_notification_events` and `push_notification_deliveries` tables for
  the outbox event and per-device delivery status. Test background/closed-app rendering on
  physical devices; OS and browser policy determine whether notification presentation is
  available.

The browser's native permission/installation UI and actual push delivery cannot be fully
verified by a local unit test. They require configured Supabase secrets, a deployed Edge
Function, an HTTPS frontend, a supported browser, and user-granted permission. iOS/iPadOS
push requires an installed Home Screen web app and a compatible Safari version.

## CI

GitHub Actions runs `npm ci`, the production build, and the test suite on Node.js 20 and 22 for pushes and pull requests targeting `main`.
