# POS

A Point of Sale system for a small shop or distributor.

- **Website** (this folder): plain HTML + CSS + JavaScript. No build step.
- **Backend** (`apps-script/`): Google Apps Script. Your data is stored in a Google Sheet.
- **Specification**: `docs/POS_System_Specification.md` describes everything, so another developer (or AI) can rebuild the system.

## 1. What is in the folder

```
POS/
├─ index.html                 the page (menu, empty areas, loads the files below)
├─ css/
│  ├─ style.css               layout, buttons, tables, dashboard cards
│  └─ pos-theme.css           the colourful POS screen (change colours here)
├─ js/                        loaded in this order by index.html
│  ├─ config.js               ★ your Web App URL goes here
│  ├─ core.js                 shared helpers, state, API call, login, menu
│  ├─ receipt.js              receipt printing
│  ├─ dashboard.js            dashboard, low stock, purchase orders
│  ├─ payments.js             cheques & credits, rejected cheques, receiving money
│  ├─ pos.js                  POS screen, cart, checkout, returns, credit mode
│  ├─ products.js             products, product history, categories, stock count
│  ├─ suppliers.js            supplier invoices, returns to supplier
│  ├─ sales.js                sales list, edit/delete sale, end-of-day closing
│  ├─ customers.js            customers and customer profile
│  ├─ reports.js              reports, expenses, PDF printing (summary, price list)
│  ├─ settings.js             settings, users, backups
│  └─ main.js                 loaded last: connects menu names to screens, starts the app
├─ apps-script/               the backend (every file shares one Apps Script project)
│  ├─ Config.gs  Core.gs  Auth.gs  Settings.gs  Products.gs  Customers.gs
│  ├─ Sales.gs  Payments.gs  Orders.gs  SupplierInvoices.gs  Returns.gs
│  ├─ Expenses.gs  Reports.gs  Api.gs
│  └─ appsscript.json         project settings (time zone, web app access)
├─ docs/POS_System_Specification.md
├─ .github/                   CI checks, GitHub Pages deploy, PR and issue templates
├─ .vscode/                   VS Code settings, recommended extensions, tasks
├─ .clasp.json.example        copy to .clasp.json to use clasp (section 4, option B)
├─ CONTRIBUTING.md            branch workflow, commit messages, releases
├─ CHANGELOG.md               what changed in each version
├─ scripts/build-apps-script.mjs  builds the single Code.gs for Google
└─ package.json               shortcuts: npm start, npm run build:backend
```

## 2. Run the website in VS Code (5 minutes)

1. Install **VS Code** (code.visualstudio.com).
2. **File > Open Folder...** and choose the `POS` folder.
3. VS Code asks to install the recommended extension: click **Install** (it is **Live Server**). If it does not ask: press `Ctrl+Shift+X`, search **Live Server** (Ritwick Dey) and install it.
4. Open `js/config.js` and paste your Web App URL (section 3 shows how to get one):
   ```js
   const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/XXXXXXXX/exec";
   ```
5. Right-click `index.html` > **Open with Live Server**. The POS opens at `http://127.0.0.1:5500`.
6. Edit any file and save: the page reloads by itself.

No Live Server? Open the VS Code terminal (``Ctrl+` ``) and run one of:

```bash
npx --yes serve -l 5500 .          # needs Node.js (nodejs.org)
python -m http.server 5500         # needs Python
```
then open `http://localhost:5500`. (Opening `index.html` by double-click can also work, but a local server is better.)

## 3. Create the backend (first time)

1. Create a new **Google Sheet** (sheets.new). Name it "POS Database".
2. **Extensions > Apps Script**.
3. Create one file per `.gs` in `apps-script/` (the **+** next to *Files* > **Script**), name it without `.gs`, and paste the content. The order does not matter. Delete the empty default `Code.gs` if you do not need it.
   - Optional: *Project Settings* > tick **Show "appsscript.json" manifest file**, then paste `appsscript.json`.
4. Select the function **`setupDatabase`** and click **Run** (accept the permissions). It creates every sheet.
5. **Deploy > New deployment > Web app**: Execute as **Me**, Who has access **Anyone**. Click **Deploy** and copy the **Web app URL** (ends with `/exec`).
6. Paste that URL into `js/config.js` (section 2, step 4).
7. Open the POS. On the first start it asks you to create the **Admin** account.

### Changing the backend later
This first deployment is the one GitHub keeps updating later (section 4). Put its URL in `js/config.js`: the automatic deploy reads the deployment from there.

## 4. Updating the backend

Backend changes are deployed **automatically by GitHub**: when a change to `apps-script/` is merged into `main`,
GitHub builds the single `Code.gs`, uploads it to your Apps Script project and publishes a new version of the web app (same URL).
The one-time setup and the rules are in [`CONTRIBUTING.md`](CONTRIBUTING.md#backend-deploys-automatic).

To see the exact `Code.gs` that will be uploaded: `npm run build:backend` (writes `build/apps-script/Code.gs`).

## 5. Working with GitHub

This repository uses a company-style workflow. **Read [`CONTRIBUTING.md`](CONTRIBUTING.md) before making changes.**

- `main` = production. Every merge into `main` redeploys the website to GitHub Pages automatically.
- `develop` = the next release. All work goes into `develop` first through a Pull Request.
- New work happens on its own branch: `feature/...`, `fix/...`, `hotfix/...`.
- Every Pull Request is checked automatically (CI) for JavaScript and JSON errors.

```bash
git clone https://github.com/VenukaMahanama/POS.git
cd POS
git checkout develop
git checkout -b feature/my-change
```

Note: the website calls the Web App URL in `js/config.js`, so anyone who opens the site can see it. Access to data is protected by the POS login (`apps-script/Auth.gs`), not by hiding the URL. Never commit passwords or `.clasp.json`.

## 6. Where do I change...?

| I want to change | File |
|---|---|
| The server address | `js/config.js` |
| POS colours, tile style, buttons | `css/pos-theme.css` |
| What a POS product tile shows | `drawGrid()` in `js/pos.js` |
| Cart, discount, payment, checkout | `js/pos.js` |
| Top bar: role, logout, Business site button | `renderUsr()` in `js/core.js` (the address is the *Business site link* in Settings) |
| Cheques, credits, rejected cheques | `js/payments.js` + `apps-script/Payments.gs` |
| Supplier invoice page (payment type, locked items, discount, draft) | `drawInvRows()` in `js/suppliers.js` + `apps-script/SupplierInvoices.gs` |
| Adding a customer from the POS | `posAddCust()` in `js/pos.js` |
| Dashboard figures | `js/dashboard.js` + `apps-script/Reports.gs` |
| PDF reports and price list | `js/reports.js` + `getStockReport_` in `Reports.gs` |
| Stock, product history | `js/products.js` + `apps-script/Products.gs` |
| Sales (create, edit, delete) | `js/sales.js` + `apps-script/Sales.gs` |
| Sheet columns (add a field) | `apps-script/Config.gs` (add the column at the END, then change `SCHEMA_VER` in `Core.gs`) |
| Customer statement, ageing report | `printStatement()` / `printAgeing()` in `js/reports.js` |
| Low stock rule, order suggestions | `isLowP()` / `lowSugg()` in `js/dashboard.js` + `isLow_()` in `Products.gs` |
| Price change history | `logPrice_()` in `apps-script/Products.gs` |
| Yearly archive | `archiveOldSales_()` in `apps-script/Settings.gs` + `drawArchive()` in `js/settings.js` |
| Offline selling (device copy, waiting sales, sending) | `js/offline.js` + `clientRef`/`offline` in `createSale_` (`Sales.gs`). New page files must also be listed in `SHELL` in `sw.js` (CI checks this) |
| Adding a new backend action | write the function, then add it to `actions_()` in `Api.gs` (and to `CASHIER_ACTIONS` in `Auth.gs` if cashiers may use it) |

## 7. Problems

- **"Set GOOGLE_SCRIPT_URL ..." message:** `js/config.js` still has the placeholder.
- **"Unknown action" or a new feature does nothing:** the backend was not redeployed. Check the **Deploy Apps Script backend** run in GitHub's **Actions** tab.
- **Blank page or red errors:** press `F12` > *Console*. A file that does not load usually means the folder was opened one level too high; open the folder that contains `index.html`.
- **Log-in asks again and again:** the Web App access must be **Anyone**.
- **Wrong dates or times:** set the same time zone in *Project Settings* of Apps Script and in `appsscript.json`.
- **Old page after an update:** hard refresh with `Ctrl+Shift+R`. (Every deploy changes the `?v=` links automatically.)

## 8. Speed notes

- **Keep-warm (recommended, once):** in the Apps Script editor choose the function **`installKeepWarm`** and click **Run**. Every 5 minutes it refreshes a small cache of products, customers, categories and settings, so the first click of the day is fast. To switch it off, run **`removeKeepWarm`**.
- Saves made in the POS show immediately for everyone. If you edit the Google Sheet **by hand**, the change shows within about 5 minutes, or run **`clearAllCaches`** to show it at once.
- After a backend change is merged into `main`, GitHub redeploys it automatically (Actions tab).

## 9. Selling without internet

On the one device used for selling, the POS keeps working when the internet drops:
- Only the **POS screen** works offline. Sales are saved on the device and shown in the bar at the bottom left.
- Receipts print with a normal number ending in **-OFF**. If that number was meanwhile used, the system gives the next free one and tells you.
- When the internet is back, waiting sales are sent automatically (log in if asked). Click the bar to see them, print a receipt again, or retry.
- If the browser was closed, open the POS: it offers **Sell offline** using the last saved data.
- **Do not clear the browser's data** (history / site data) while sales are waiting.

## 10. Kelani invoices added automatically (robot)

A small robot on the shop Mac reads new invoices from the KCL SFA site every day at 4 pm and adds them to **Invoices** (not received). See [`robot/README.md`](robot/README.md).

## 11. Install as an app

The site can be installed on a phone, tablet or computer so it opens full-screen with its own icon. It must be opened over **https** (GitHub Pages works) or on `localhost`.
- **Android (Chrome):** menu **⋮ > Install app** (or *Add to Home screen*).
- **iPhone / iPad (Safari):** **Share > Add to Home Screen**.
- **Windows / Mac (Chrome or Edge):** click the install icon at the right end of the address bar.

Files: `manifest.json`, `sw.js` and the `icons/` folder. To change the colour or name, edit `manifest.json`.
