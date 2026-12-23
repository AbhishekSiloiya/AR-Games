# Racket Games cloud releases

GitHub is the source of truth. Open a pull request from your development branch into `release/racket-games`. The Racket Games build workflow installs the lockfile on a GitHub-hosted Linux runner, runs the focused rules and isolation checks, builds the Vite site, and runs the Chromium simulator smoke test. Review the checks before merging.

On a release branch push, GitHub Actions produces `air-racket-games-<commit>.zip` as a 30-day artifact. The archive contains the contents of `dist-racket-games/` and a `commit.txt` identifying its source. The verified ZIP is eligible for the separate Google Drive archive job after authorization.

The linked Vercel project `air-racket-games` builds `release/racket-games` with Node 26, `npm ci`, and `npm run check:racket-games && npm run build:racket-games`. It publishes `dist-racket-games` at [air-racket-games.vercel.app](https://air-racket-games.vercel.app/). Vercel waits for the GitHub **Build and smoke test** check before assigning the production domain. Read the live revision at [/commit.txt](https://air-racket-games.vercel.app/commit.txt). Use the Vercel deployment list to roll back to a known-good deployment if needed.

- [GitHub release branch](https://github.com/AbhishekSiloiya/AR-Games/tree/release/racket-games)
- [GitHub Actions](https://github.com/AbhishekSiloiya/AR-Games/actions)
- [Vercel deployments](https://vercel.com/abhishek-siloiyas-projects/air-racket-games/deployments)
- [Cloud Builds folder](https://drive.google.com/drive/folders/1D61ESpbqUtH-2z8JYJKRtt8XVvvFp9VF)

## Enable the Drive ZIP archive

The download and upload run on a GitHub-hosted runner. The Drive job is independent of the Vercel deployment check.

1. In a dedicated Google Cloud OAuth app with the Drive API enabled, obtain offline user authorization for `https://www.googleapis.com/auth/drive.file`. Use the Drive account that should own the ZIPs. Keep the app in a publishing state that supports durable refresh tokens. The [Google OAuth offline access guide](https://developers.google.com/identity/protocols/oauth2/web-server#offline) documents refresh tokens.
2. Add the JSON object containing `client_id`, `client_secret` and `refresh_token` directly to the GitHub environment `racket-drive` as the secret `RACKET_DRIVE_OAUTH`. Restrict the environment's deployment branches to `release/racket-games` before adding the secret.
3. Set the repository Actions variable `RACKET_DRIVE_ARCHIVE` to `true`. Run the pipeline with the next release branch push and confirm the archive job succeeds.
4. The uploader creates **Racket Games ZIP Archive** in My Drive on first use. Move that folder into **Cloud Builds** once. The uploader finds it by its Drive app property after a move and keeps one ZIP per verified commit.
