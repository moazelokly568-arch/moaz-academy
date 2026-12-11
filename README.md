# moaz-academy — ME Learning

English academy (A1–C2) as a single-page web app, published with GitHub Pages:
https://moazelokly568-arch.github.io/moaz-academy/

## Files

- `index.html` — the whole app (UI, content, admin console).
- `manifest.json` — PWA manifest (name, icons, standalone display).
- `sw.js` — service worker: installable, works offline, HTML is network-first so deploys land immediately.
- `app-version.json` — `{versionCode, versionName, apkUrl}`, read at launch by the Android wrapper to detect updates.
- `icons/` — 192, 512 and 512-maskable PNG icons.
- `README_AR.md` — Arabic instructions for the owner (install, APK, admin).

## Security note

`ME_PUBLIC_CLOUD_SYNC` in `index.html` is `false` on purpose. It used to push the full student registry
to a public ntfy.sh topic with no authentication, and to apply records posted there. Do not turn it back
on without a real authenticated backend (Firebase Auth + Firestore).

## Backups

The previous state of this repo before the December 2026 fixes is tagged `backup-before-fixes-20261212`.
