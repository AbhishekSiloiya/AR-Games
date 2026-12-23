import { copyFileSync, writeFileSync } from 'node:fs';

// Keep assets absolute and give this build its own homepage, independent of MOON.
copyFileSync('dist-racket-games/racket-games/index.html', 'dist-racket-games/index.html');
writeFileSync('dist-racket-games/vercel.json', JSON.stringify({
  cleanUrls: false,
  headers: [{ source: '/(.*)', headers: [
    { key: 'Permissions-Policy', value: 'camera=(self), microphone=()' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
  ] }],
}, null, 2));
