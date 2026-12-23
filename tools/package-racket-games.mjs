import { copyFileSync } from 'node:fs';

// Keep assets absolute and give this build its own homepage, independent of MOON.
copyFileSync('dist-racket-games/racket-games/index.html', 'dist-racket-games/index.html');
