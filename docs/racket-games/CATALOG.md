# Initial game catalog

| Order | Game | Current state | First playable scope | Input target | Release gate |
| --- | --- | --- | --- | --- | --- |
| 1 | Table tennis V2 | Playable hand controls + experimental calibrated colored-face racket tracker | Existing 5 rivals, First-to-5 sets, 60-second rally, toss serve, spin, practice, paddle locker | Calibrated bright physical racket face, either hand; hand mode chosen explicitly | Real-racket hardware acceptance, lighting/blur/false-positive evaluation; current pixel-worker fixtures pass |
| 2 | Lawn tennis | Planned | Solo baseline target rally, forehand/backhand, shot placement; serve later | Tennis racket; reuse validated object input contract | Usable racket tracking through broad swings and tablet pacing |
| 3 | Squash | Planned | Solo wall rally, legal bounce and miss feedback, streak targets | Squash racket | Predictable rebounds, safe camera framing, no unintended contacts |
| 4 | Golf | Planned | Putting first, then short chipping targets; full drives later | Club head/shaft tracking experiment | Reliable low-speed club tracking and direction; no claimed real-world distance accuracy |

Golf sits in this collection as requested even though its controller is a club. Shared technology should follow demonstrated needs; do not force full golf swing physics into the racket model.

## Build order

Finish and measure table-tennis object input first. Use the same observation format and recovery lifecycle for lawn tennis, then squash. Run golf as a separate club-tracking feasibility experiment. Do not launch three placeholder games as if they were playable.

Each game needs a short design brief, its own input calibration, meaningful rule tests, a complete round/replay flow, distinct anticipation/hit/miss feedback, tablet checks and a release record.
