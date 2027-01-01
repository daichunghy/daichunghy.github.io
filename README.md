# Chung Hy Dai Portfolio

Active static portfolio workspace for market research, consumer insights, and applied analytics work.

## Current Site

- Production: `https://daichunghy.github.io/portfolio/index.html`
- Do not use `https://daichunghy.github.io/` as the current portfolio target. Root-level HTML pages are intentionally not deployed so there is only one live website version to edit and verify.
- Stale Cloudflare hosts may still appear in old config, including `https://daichunghy-portfolio.pages.dev/` and `https://chunghy.pages.dev/`; use the GitHub Pages URL above as the canonical current site unless DNS/deploy config is updated.
- Workspace: `/Users/macos/Desktop/portfolio_hy_resources_github`
- Preview: `npm run preview` then `http://127.0.0.1:4173/`

## Common Commands

- `npm run build` builds responsive images, CSS, and JS.
- `npm run stage:pages` builds and stages the deployable site into `.deploy/public`.
- `npm run check:local` checks staged HTML and local site references.
- `npm run audit:externals` audits external links and mirrored media.
- `npm run preview` stages the site and serves `.deploy/public` locally.

## Deploying Changes

The primary production website is hosted on **GitHub Pages** and deploys automatically via GitHub Actions. Pull requests targeting main run the same build and security checks without uploading a Pages artifact or deploying. Production deployment is limited to main:
1. Make and verify changes locally (e.g. `npm run preview` and `npm run check:local`).
2. Stage and commit changes:
   ```bash
   git add .
   git commit -m "Describe your changes"
   ```
3. Push to the `main` branch to trigger deployment:
   ```bash
   git push origin main
   ```
4. Verify the deployment status on the GitHub Actions tab of your repository.

## Agent Notes

Use this folder for all current portfolio edits. Legacy folders on Desktop are kept only as reference snapshots and should not be opened as the active website. Current pages live under `portfolio/`; do not recreate duplicate root-level HTML pages.

Publication wording is intentionally evidence-based:

- Published Springer chapter: virtual influencer study, DOI `10.1007/978-981-96-4116-1_9`.
- Proceedings-linked output: FCBEM 2025 nutrition paper with hosted PDF.
- CIEMB outputs: keep as manuscript/conference context until external proof or exported Gmail evidence is attached.
