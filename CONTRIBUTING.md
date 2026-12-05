# How we work on this project

This repository follows a simple company-style Git workflow. Nobody works directly on `main`.

## Branches

| Branch | Purpose | Deploys to |
|---|---|---|
| `main` | Production. What the shop uses right now. Always stable. | GitHub Pages (automatic) |
| `develop` | Integration. Finished work waits here until the next release. | — |
| `feature/<short-name>` | A new feature, e.g. `feature/loyalty-points` | — |
| `fix/<short-name>` | A normal bug fix, e.g. `fix/receipt-total` | — |
| `hotfix/<short-name>` | An urgent fix for production, e.g. `hotfix/login-loop` | — |
| `chore/<short-name>`, `docs/<short-name>` | Maintenance, tooling, documentation | — |

Use lowercase and hyphens in branch names.

## Everyday flow

```bash
git checkout develop
git pull
git checkout -b feature/my-change      # 1. start a branch from develop
# ...edit, test...
git add .
git commit -m "feat(pos): add loyalty points to checkout"
git push -u origin feature/my-change   # 2. push it
```

3. On GitHub, open a **Pull Request** from your branch **into `develop`**.
4. CI must pass (green tick) and the PR must be reviewed, then **Squash and merge**.
5. Delete the branch after merging.

## Releasing to production

1. Open a Pull Request from **`develop` into `main`**, titled e.g. `Release v10.1.0`.
2. Move the **Unreleased** notes in `CHANGELOG.md` under the new version and bump `version` in `package.json`.
3. Merge. GitHub Pages redeploys the website automatically.
4. If any `apps-script/` file changed, the **Deploy Apps Script backend** workflow updates Google automatically (see below). Check it got a green tick in the **Actions** tab.
5. Create a tag/release on GitHub: `v10.1.0`.

## Backend deploys (automatic)

The live Apps Script project runs **one file, `Code.gs`**, built from the separate files in `apps-script/`.
When a change to `apps-script/` is merged into `main`, the workflow `.github/workflows/apps-script.yml`:

1. checks the code for syntax errors,
2. builds `Code.gs` with `scripts/build-apps-script.mjs` (same order as `.clasp.json.example`),
3. uploads it with `clasp push` (the live `appsscript.json` settings are kept as they are),
4. publishes a **new version of the existing web app deployment**, so the URL never changes.

You can also run it by hand: **Actions > Deploy Apps Script backend > Run workflow**.

**Never edit the code in the Apps Script editor** and never run `clasp push` from your computer: the next deploy would overwrite it.
Make every change in `apps-script/` through a pull request.

### One-time setup (the owner does this once)

1. Turn on the Apps Script API: <https://script.google.com/home/usersettings> > **Google Apps Script API** > On.
2. On your computer (needs Node.js): run `npx @google/clasp login` and sign in with the Google account that owns the project.
   This creates the file `~/.clasprc.json`.
3. Copy that file's contents (Mac: `pbcopy < ~/.clasprc.json`).
4. GitHub > **Settings > Secrets and variables > Actions > New repository secret**: name `CLASPRC_JSON`, paste, **Add secret**.
5. Delete the copy from your clipboard by copying something else.

The secret is a Google login: anyone who can change this repository's workflows could use it. Keep the repository's collaborators to people you trust.
To revoke it: <https://myaccount.google.com/permissions> > remove **clasp**.

## Hotfixes (production is broken)

1. Branch from `main`: `git checkout main && git pull && git checkout -b hotfix/short-name`.
2. Fix, PR into `main`, merge, deploy.
3. Merge `main` back into `develop` so the fix is not lost.

## Commit messages

Format: `type(scope): what changed` — short, present tense.

- Types: `feat`, `fix`, `refactor`, `style`, `docs`, `chore`, `perf`
- Scopes: `pos`, `sales`, `products`, `customers`, `payments`, `suppliers`, `reports`, `settings`, `auth`, `backend`, `ui`

Examples:
```
feat(reports): add monthly profit PDF
fix(pos): correct discount rounding on credit sales
chore: bump cache version to v12
```

## Versioning

We use [Semantic Versioning](https://semver.org): `MAJOR.MINOR.PATCH`.
- PATCH (10.0.**1**): bug fixes only
- MINOR (10.**1**.0): new features, nothing breaks
- MAJOR (**11**.0.0): changes that need the Sheet or setup to change

## Rules

- Never commit `.clasp.json`, passwords, or customer data.
- Changing Sheet columns: add new columns at the **end** in `Config.gs` and bump `SCHEMA_VER` in `Core.gs`.
- You do not need to change the `?v=` numbers in `index.html`: every deploy replaces them automatically.
