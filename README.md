# moaz-academy — ME Learning

English academy (A1–C2) as a single-page web app, published with GitHub Pages:
https://moazelokly568-arch.github.io/moaz-academy/

## Files

- `index.html` — the whole app (UI, content, admin console).
- `manifest.json` — PWA manifest (name, icons, standalone display).
- `sw.js` — service worker: installable, works offline, HTML is network-first so deploys land immediately.
- `app-version.json` — `{versionCode, versionName, apkUrl}`, read at launch by the Android wrapper to detect updates.
- `icons/` — 192, 512 and 512-maskable PNG icons.
- `firestore.rules` — the real admin check: who may read or change a student record (deploy in the Firebase console).
- `README_AR.md` — Arabic instructions for the owner (install, APK, admin).

## Removed duplicate builds

`ME_Learning_Academy_App.html`, `Moaz_Elokly_Academy_App.html`, `english_from_zero.html` and a
fourth Arabic-named export were older copies of the same app, served at their own URLs and linked
from nowhere. They are gone; `index.html` is the only build. `moaz-english-academy.zip` is still here
but holds a much older, smaller build — say the word and it goes too.

## Security note

`ME_PUBLIC_CLOUD_SYNC` in `index.html` is `false` on purpose. It used to push the full student registry
to a public ntfy.sh topic with no authentication, and to apply records posted there. Do not turn it back
on without a real authenticated backend (Firebase Auth + Firestore).

## Content packs — the paid lessons are not in the page

`index.html` used to carry the lesson text itself, so the subscription lock was only a modal: anyone who
opened devtools had the content. The lesson text now lives in Firestore, and `firestore.rules` decides
who may read it.

- `lessons/{packId}` — one document per pack (`partCount`, `items`, `version`, `updatedAt`, `seededBy`).
- `lessons/{packId}/parts/{n}` — the payload, split into parts of at most 200,000 characters.
- `<script id="me-content-packs">` in `index.html` fetches a pack, hands it to the same array the page
  used to declare, and keeps one device copy in IndexedDB keyed to that student and to the subscription
  end date it was cached under. Offline keeps working for the subscriber who loaded it; another account
  on the same phone, or the same account after that date, gets nothing.
- The rules read the student's own record on the server: `accountStatus == 'active'` and
  `accessExpiresAt` in the future (or null). Those fields are not in the list a student may update, so
  no client can extend its own subscription.

### First deploy (safe on its own — nothing changes for anyone)

1. Paste the new `firestore.rules` in the Firebase console for project `me-learning-51e56` and publish.
2. Deploy this build.
3. Sign in as the owner, open `#admin`, press **رفع دروس القواعد إلى Firestore**. It writes the pack,
   reads it back and compares it before it reports success.
4. Check the three cases: a subscriber sees the lessons, an expired account sees the lock card, signed
   out sees the lock card.

### Second deploy (removes the lesson text from the page)

Only after step 3 succeeded. The branch `content-pack/remove-embedded-lessons` empties the embedded
array; merge it, deploy, and the lesson text exists only in Firestore. Skipping this leaves the content
readable in devtools exactly as before, so the gate protects nothing.

## Backups

The previous state of this repo before the December 2026 fixes is tagged `backup-before-fixes-20261212`.
