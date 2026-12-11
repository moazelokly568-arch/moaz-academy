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

## Backups

The previous state of this repo before the December 2026 fixes is tagged `backup-before-fixes-20261212`.
