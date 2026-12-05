# Changelog

All notable changes to this project are recorded here.
Format based on [Keep a Changelog](https://keepachangelog.com), versions follow [Semantic Versioning](https://semver.org).

## [Unreleased]

### Added
- **Automatic backend deploys**: merging `apps-script/` changes into `main` builds `Code.gs`, uploads it with clasp and publishes a new version of the existing web app (`.github/workflows/apps-script.yml`). Needs the `CLASPRC_JSON` secret once.
- `scripts/build-apps-script.mjs` and `npm run build:backend`.

### Removed
- **Assistant page**: its five buttons repeated the Dashboard and Reports.
- **JSONP read fallback**: the website no longer retries reads with a GET request that put the login token in the web address. All requests use POST. *(Backend change: redeploy Apps Script.)*
- **Barcode**: the backend no longer reads or checks barcodes. The empty `barcode` column stays in the Products sheet so the other columns keep their position.
- Leftover `NEW` developer comments in the backend code.

### Changed
- Repository reorganised: removed the duplicate `POS/` folder, moved `.vscode/` to the root.
- GitHub Pages now publishes only the website files (not `apps-script/` or `docs/`).
- Removed a duplicate deploy workflow.

### Added
- Branch workflow (`main`, `develop`, `feature/*`, `fix/*`, `hotfix/*`) documented in `CONTRIBUTING.md`.
- CI workflow that syntax-checks all JavaScript, Apps Script and JSON files on every pull request.
- Pull request template, issue templates, `CODEOWNERS`, `.editorconfig`.

## [10.0.0] - 2026-12-05

### Added
- First version on GitHub: POS screen, sales, products, customers, payments (cheques and credits), supplier invoices, returns, expenses, reports, settings, users and backups, installable as an app.
