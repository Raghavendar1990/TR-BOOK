# TR BOOK GitHub Pages setup

The Pages workflow builds the app with Vite base path `/TR-BOOK/`, runs lint and unit tests, uploads `dist`, and deploys from the `github-pages` environment.

## Enable publishing

- If GitHub Pages is already enabled for this repository, no extra token is required.
- If Pages is not enabled, either select **Settings → Pages → Build and deployment → Source → GitHub Actions**, or create a repository secret named `PAGES_ENABLEMENT_TOKEN` with permission to enable Pages for this repository. The workflow's enablement step uses this secret only in the dedicated enablement job.
- This repository is currently public temporarily for GitHub Free Pages. If it is made private later, GitHub Pages will require a supported paid plan; otherwise move the deployment to another host first.

The deployed Pages site is a public website. TR BOOK ledger data remains local to the app/device; do not publish personal ledger data or other secrets in the static site.
