## What does this change?

<!-- One or two sentences. Link the issue if there is one: "Closes #12" -->

## Type of change

- [ ] Bug fix (`fix/...`)
- [ ] New feature (`feature/...`)
- [ ] Urgent production fix (`hotfix/...`)
- [ ] Maintenance / docs (`chore/...`, `docs/...`)

## Parts affected

- [ ] Website (`index.html`, `js/`, `css/`)
- [ ] Backend (`apps-script/`) — **needs a new Apps Script deployment after merge**
- [ ] Sheet columns (`Config.gs`) — `SCHEMA_VER` in `Core.gs` updated

## Checklist

- [ ] Tested on the local site (`npm start`) against the test backend
- [ ] Cache version (`?v=`) in `index.html` bumped if JS/CSS changed
- [ ] `CHANGELOG.md` updated under **Unreleased**
- [ ] No secrets, passwords or personal data added
