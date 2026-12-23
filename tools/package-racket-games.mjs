import { copyFileSync, writeFileSync } from 'node:fs';

// Keep assets absolute and give this build its own homepage, independent of MOON.
copyFileSync('dist-racket-games/racket-games/index.html', 'dist-racket-games/index.html');

const commit = process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GITHUB_SHA;
if (/^[a-f0-9]{40}$/.test(commit ?? '')) {
  writeFileSync('dist-racket-games/commit.txt', `${commit}\n`);
}
