# Changelog

All notable changes to this project are recorded here.
Format based on [Keep a Changelog](https://keepachangelog.com), versions follow [Semantic Versioning](https://semver.org).

## [Unreleased]

### Added
- **Rep / cashier interface**: the cashier role (your sales rep at the counter) starts on the till and can see everything, but cannot edit: customers can be added but not changed, prices and products cannot be changed, cheques cannot be marked rejected.
- **Discount limit** for cashiers/reps (Settings: "highest bill discount (%) without an admin", default 5%; empty = no limit), checked on the till and by the backend.
- **Cash received & change** on cash sales, with quick amount buttons; printed on the receipt.
- **Hold a bill**: put the current bill aside (⏸ Hold), serve the next customer, open it again from 📋 Held.
- **Best-seller buttons**: one tap adds the 12 best sellers of the last 30 days.
- **Shift start**: the cashier/rep enters the opening cash once a day (new `Shifts` sheet); End-of-day closing starts from it.

### Changed
- Database schema `r10`: `Shifts` sheet and the `repMaxDiscount` setting (added automatically).


### Changed
- **Robot setup simplified**: the SFA login is tested right after typing it (with the site's own error message and a screenshot when it fails), and the robot registers its key with the POS through a one-time Admin login instead of copying it into Apps Script (new admin-only action `setRobotKey`).


### Added
- **SFA invoice robot** (`robot/`): on the shop Mac, every day at 4 pm, reads the last 7 days of invoices from KCL SFA > Confirm Received Stock and adds new ones to POS > Invoices as not received (prices/discounts from your records; duplicates skipped). Read-only on the SFA site. One-command setup with the SFA login in the Mac Keychain.
- Backend action `importSfaInvoices`, usable only with the `ROBOT_KEY` script property (not with a normal login).


### Changed
- **Faster screens**: a screen opened before shows at once from the last answer kept on the device and updates itself a moment later if anything changed ("↻ updating…" at the bottom right; if you already started typing, a "New data" button appears instead). Right after saving anything, screens wait for fresh data, so old figures are never shown after a change.
- **Faster start**: the POS opens at once from the copy on the device; one request (`getBoot`) then brings settings, products, categories, customers and special prices instead of four.
- Keep-warm trigger switched on (every 5 minutes); `installDailyBackup()` added to switch on the daily backup from the editor.


### Added
- **Offline selling (one device)**: without internet the POS screen keeps working from a copy of products, customers, special prices and settings kept on the device. Sales are stored on the device, print with a normal invoice number ending in `-OFF` (e.g. `INV-20261206-0012-OFF`) and are sent automatically when the internet is back and someone is logged in. A sale can never be saved twice (each carries a unique `clientRef`). The POS can also start without internet ("Sell offline"). A bar at the bottom left shows offline / waiting / failed sales.
- `getCustomerPrices` without a customer returns every special price (for the offline copy).

### Changed
- Database schema `r9`: `Sales.clientRef` column (added automatically).
- Offline sales keep the price charged at the time and are recorded even if stock goes below zero.


### Added
- **Customer statement** (Customers > profile > 🖨 Statement): what the customer owes, split by how late it is, every open bill and cheque, and payments received in the last 90 days.
- **Ageing report** (Cheques & Credits > 🖨 Ageing report): every customer's balance split into not yet due / 1-30 / 31-60 / 61-90 / over 90 days.
- **No reorder** option on products: the item never shows as low stock.
- **Order suggestions** on Low Stock: enough to last 7-60 days at the last 30 days' selling speed; "Order all" uses them.
- **Price change history**: every selling-price and cost change is recorded (new `PriceChanges` sheet) and shown in the product's history.
- **Yearly archive** (Settings): moves sales older than 1 January of last year to a separate Archive spreadsheet, after a full backup; never moves a sale that still has money owed.
- **Installable app**: the POS can be installed from Chrome/Edge (address bar > Install) and opens without internet.

### Changed
- `?v=` cache numbers are set automatically on every deploy.
- `Config.gs` default settings no longer contain the business's own details.
- Database schema `r8`: `Products.noReorder` column, `PriceChanges` sheet (added automatically).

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
