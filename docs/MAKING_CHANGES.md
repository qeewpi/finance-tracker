# Making Changes & Deploying

Run all steps from the repo root (where `.git` and `.clasp.json` live). A successful `clasp push` uploads files but does **not** update the active Web App deployment.

## Deployment Checklist

1. **Verify, test & build the UI (when `src/` or `app.html` changed).** Regenerate `App.html`:

   ```powershell
   npm run verify
   npm run build
   ```

   *(Note: `npm run verify` runs `check:css` + `eslint` + `tsc --noEmit` + Playwright `test:ui`. If you intentionally changed visual layout, refresh golden screenshots with `npm run test:ui:update` after inspecting the diff.)*

2. **Bump cache versions in `Code.gs`.**
   - **`HTML_CACHE_VERSION`** (REQUIRED whenever `App.html` changes): increment `const HTML_CACHE_VERSION = <n>;` by 1 so the Web App serves the new `App.html` instead of a stale cached copy.
   - **`CACHE_KEY_HOME`** (REQUIRED whenever `getHomeDashboardData()` adds/changes fields): increment `const CACHE_KEY_HOME = "home_data_v<n>";` by 1 so the Web App does not serve stale cached dashboard JSON. **Do not skip this step or leave changes local-only.**

3. **Review the Git changes.** Check `git status --short` and `git diff --check`. Stage only intended project files; exclude unrelated changes or secrets.

4. **Commit and push to GitHub.** Use a **Conventional Commit** message (`feat:`, `fix:`, `docs:`, `refactor:`, `chore:`):

   ```powershell
   git add <intended-files>
   git commit -m "<type>(<scope>): <imperative summary>"
   git push
   ```

5. **Push files to Apps Script.** Run and confirm files pushed successfully (if running in a remote/headless environment without `~/.clasprc.json`, install `@google/clasp` and run `clasp login --no-localhost` first):

   ```powershell
   clasp push --force
   ```

6. **Deploy the active Web App.** Update the single existing deployment with its fixed ID and a short description (**never omit `-i`**, or Apps Script creates a duplicate active deployment with a new URL):

   ```powershell
   clasp deploy -i AKfycbw3AiumgsGMrKz13wDRyWpkGUuOZBaW5DSM57MHZhqZ8XjiFat74CjrcNYmvZOe5s3c -d "<description>"
   ```

   If a duplicate deployment is ever created by mistake, remove it with `clasp undeploy <deploymentId>` so only `@HEAD` and the fixed deployment above remain active.

7. **Verify & report.** Confirm `clasp deploy` reports the expected deployment ID and new version number. Report the commit hash, new `HTML_CACHE_VERSION`, and deployed version. If any step fails, stop and report which step failed; never claim a change is live after only building locally.

8. **Check the live page after deployment.** Reload or reopen the Web App and confirm the intended UI is visible.
