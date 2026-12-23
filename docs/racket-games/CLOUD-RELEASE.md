# Racket Games cloud releases

GitHub is the source of truth. Open a pull request from your development branch into `release/racket-games`. The Racket Games build workflow installs the lockfile on a GitHub-hosted Linux runner, runs the focused rules and isolation checks, builds the Vite site, and runs the Chromium simulator smoke test. Review the checks before merging.

On a release branch push, GitHub Actions produces `air-racket-games-<commit>.zip` as a 30-day artifact. The archive contains the contents of `dist-racket-games/` and a `commit.txt` identifying its source. Google Drive's Racket Games / Cloud Builds folder is the archive destination.

The linked Vercel project `air-racket-games` builds `release/racket-games` with Node 26, `npm ci`, and `npm run check:racket-games && npm run build:racket-games`. It publishes `dist-racket-games` at [air-racket-games.vercel.app](https://air-racket-games.vercel.app/). Vercel waits for the GitHub **Build and smoke test** check before assigning the production domain. Read the live revision at [/commit.txt](https://air-racket-games.vercel.app/commit.txt). Use the Vercel deployment list to roll back to a known-good deployment if needed.

- [GitHub release branch](https://github.com/AbhishekSiloiya/AR-Games/tree/release/racket-games)
- [GitHub Actions](https://github.com/AbhishekSiloiya/AR-Games/actions)
- [Vercel deployments](https://vercel.com/abhishek-siloiyas-projects/air-racket-games/deployments)
- [Cloud Builds folder](https://drive.google.com/drive/folders/1D61ESpbqUtH-2z8JYJKRtt8XVvvFp9VF)
