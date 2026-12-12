// Record only the fixed fields used for live playtest diagnostics.
const games = new Set('pulse run slice keepy leaks sprint jacks forge lumber smash goalie jab beat rocket freeze wipe shapeup tabletennis'.split(' '));
const characters = new Set(['rizzquake', 'sway', 'kip']);
const events = new Set(['started', 'finished', 'startup_failed', 'exited']);

export default function gameLog(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  if (req.headers.origin !== 'https://ar-games-gamma.vercel.app') return res.status(403).end();
  if (req.headers['content-type'] !== 'application/json') return res.status(415).end();
  const { event, game, cast, input, round } = req.body ?? {};
  if (!events.has(event) || !games.has(game) || !['camera', 'simulator'].includes(input)
      || !Array.isArray(cast) || cast.length < 1 || cast.length > 2 || !cast.every(id => characters.has(id))
      || typeof round !== 'string' || !/^[a-f0-9-]{36}$/.test(round)) return res.status(400).end();
  const entry = JSON.stringify({ type: 'moon.playtest', event, game, cast, input, round });
  if (event === 'startup_failed') console.error(entry);
  else console.info(entry);
  return res.status(204).end();
}
