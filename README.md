# KrabbyDayBF

A simple static webpage hosted on GitHub Pages for a birthday scavenger hunt. Scanning the QR code directs to a password-protected landing page that reveals a birthday gift voucher once the final clue's password is entered.

**Live URL:** [https://h3llfire23.github.io/KrabbyDayBF/](https://h3llfire23.github.io/KrabbyDayBF/)

## Files

- `index.html` — Page structure containing the password gate and the hidden voucher reveal card.
- `style.css` — Mobile-first styling, animations, and layout.
- `script.js` — Client-side password validation (case-insensitive, trims whitespace) and reveal logic.

## Customizing Later

- **Change the password:** Open `script.js` and update the `SECRET_PASSWORD` constant at the top of the file.
- **Add voucher details:** Open `index.html` and replace the placeholder text inside `#voucher-card` with the birthday message, voucher details, code, or an image (`<img>`) of the voucher.
- **Colors & styling:** Adjust the CSS variables under `:root` at the top of `style.css` to tweak the color palette.

## Deployment

This site deploys automatically via GitHub Pages from the `main` branch (`/ (root)`). Any commits pushed to `main` will update the live page at the same URL without breaking the QR code.
