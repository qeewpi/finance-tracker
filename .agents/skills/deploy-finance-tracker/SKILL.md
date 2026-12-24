---
name: deploy-finance-tracker
description: Push and deploy finance-tracker changes to GitHub and Google Apps Script (`clasp`). Use when the user asks to push, deploy, or ship changes live for `finance-tracker`.
---

# Deploy Finance Tracker

Run all commands from the repo root. If any step fails, stop immediately and report which step failed—do not claim the change is live.

## Checklist

1. **Build & typecheck the UI (when `src/` or `app.html` changed)**
   ```powershell
   npm run typecheck
   npm run build
   ```
   - Confirm `App.html` regenerated cleanly.

2. **Review Git changes**
   ```powershell
   git status --short
   git diff --check
   ```
   - Stage only intended project files; exclude unrelated changes or secrets.

3. **Check HTML cache version**
   - If `App.html` changed, verify `HTML_CACHE_VERSION` in `Code.gs` was bumped so stale markup is not reused.

4. **Commit and push to GitHub**
   - Use Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`, `chore:`):
   ```powershell
   git add <intended-files>
   git commit -m "<type>(<scope>): <imperative summary>"
   git push
   ```

5. **Push files to Apps Script**
   ```powershell
   clasp push --force
   ```
   - Confirm it reports the files pushed successfully.

6. **Deploy the active Web App**
   ```powershell
   clasp deploy -i AKfycbw3AiumgsGMrKz13wDRyWpkGUuOZBaW5DSM57MHZhqZ8XjiFat74CjrcNYmvZOe5s3c -d "<short description>"
   ```

7. **Verify and report**
   - Confirm `clasp deploy` reports deployment ID `AKfycbw3AiumgsGMrKz13wDRyWpkGUuOZBaW5DSM57MHZhqZ8XjiFat74CjrcNYmvZOe5s3c` and a new version number.
   - Report the commit hash and deployed version to the user, and remind them to reload the Web App to verify the live UI.
