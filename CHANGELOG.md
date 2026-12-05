# Changelog

All notable changes to this project are recorded here.
Format based on [Keep a Changelog](https://keepachangelog.com), versions follow [Semantic Versioning](https://semver.org).

## [Unreleased]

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
