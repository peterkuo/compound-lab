# Compound Lab

Live site (pending GitHub Pages deployment): <https://peterkuo.github.io/compound-lab/>

**Compound Lab** (`v001 · Beta`) is a fast, ad-free, 100% offline compound interest and recurring deposit visualizer with inflation-adjusted purchasing power switching and side-by-side A/B plan comparison.

## Features

- **Lump-sum + monthly recurring contributions** with exact equivalent monthly compounding (monthly, quarterly, or annual nominal rate; end-of-month or start-of-month deposits).
- **Nominal vs. Today's value (inflation-adjusted)** toggle with a faint nominal reference line in real mode so purchasing-power erosion is immediately visible.
- **A/B plan comparison overlay** with one-tap "Copy from A", instant difference calculation (`Plan B − A`), and quick scenario presets (Retirement, Home deposit, Inflation gap).
- **Interactive SVG chart** supporting mouse hover and touch scrubbing across every year with zero external charting libraries or CDNs.
- **Yearly breakdown & CSV export** (UTF-8 with BOM for clean spreadsheet import).
- **Saved scenarios & JSON backup/restore** stored locally on your device, with undoable delete and reset toast controls.
- **Shareable links** encoding plan parameters inside the URL fragment (`#...`) alongside a readable summary.
- **18 languages**, full RTL layout support for Arabic, keyboard shortcuts (`?` for help, `Ctrl+S` / `⌘S` for offline HTML download).

## Privacy & Analytics

- All inputs, saved scenarios, and backups remain on your device inside browser storage. No accounts, no backend, no ads.
- Share links store parameters only in the local URL fragment (`#...`).
- On the official GitHub Pages origin only, a single anonymous page view per visit is sent to GoatCounter (`https://taione.goatcounter.com/count`, path `/compound-lab/`). Local previews, offline files, and URL parameters are excluded.

## Offline & Home Screen

- **iPhone / iPad (Safari)**: Tap **Share → Add to Home Screen → Add**.
- **Android (Chrome)**: Open the **⋮** menu and choose **Install** or **Add to Home screen**.
- **Portable single-file HTML**: Open Help (`?`) and download the offline HTML file (or press `Ctrl+S` / `⌘S`). The downloaded file stays pinned to its version and works without internet access.

## Development

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## Author & License

I write under the pen name **TaiOne**, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

Licensed under the [MIT License](LICENSE). © 2026 TaiOne.
