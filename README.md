# KrabbyDayBF

The final stop of a birthday scavenger hunt. A QR code points here; the page is locked with a passphrase, and the right word opens the celebration and the gift.

**Live:** https://h3llfire23.github.io/KrabbyDayBF/

## How the lock works

The gift details are **encrypted** (AES-256-GCM, key derived from the passphrase with PBKDF2). They are not anywhere in this repo in plain text, so viewing the page source or browsing the repo won't spoil it. The passphrase is case-insensitive and ignores spaces.

Once unlocked, the device remembers it, so reopening the link goes straight to the celebration. Add `?reset` to the URL to lock it again on that device:

    https://h3llfire23.github.io/KrabbyDayBF/?reset

## Files

| Path | What it is |
| --- | --- |
| `index.html` | Page structure: locked door, celebration, gift card |
| `assets/style.css` | All styling and animation |
| `assets/app.js` | Unlock, decryption, confetti, calendar and countdown |
| `assets/gift.enc.js` | The encrypted gift details (generated) |
| `assets/favicon.svg` | Tab icon |
| `tools/encrypt-gift.mjs` | Re-encrypts the gift details after edits |
| `.nojekyll` | Tells GitHub Pages to serve files as-is |

## Changing the gift details or passphrase

Keep the plain-text `gift-details.json` **outside** this repo. Then, from the repo root (Node 18+):

    node tools/encrypt-gift.mjs /path/to/gift-details.json "the passphrase"

Commit the regenerated `assets/gift.enc.js`.

Useful fields in `gift-details.json`:

- `time`: set to `"11:00"` style 24-hour time to make the calendar event timed (90 minutes, Sydney time). Leave empty for an all-day event.
- `timeLabel`: the time as shown on the card, e.g. `"11:00am"`.
- `signoff`: the script line at the bottom of the card. Empty hides it.

## Deployment

GitHub Pages from `main`, `/ (root)`. Pushing to `main` updates the same URL, so the QR code keeps working.
