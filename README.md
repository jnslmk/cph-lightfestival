<img src="assets/icon.svg" width="64" height="64" alt="">

# Copenhagen Light Festival Pong

A two-player light installation based on the Fusion Toxic Game. Players time
their inputs to return a ball along a single line of light.

## Original Fusion game

The original source, assets, configuration, and tests are in
[`vendor/toxic-game/`](vendor/toxic-game/README.md), copied without changes
from [TimiOcean/toxic-game at `820f884`](https://github.com/TimiOcean/toxic-game/tree/820f8844ee7aec1ccbb6368e7f77c7ad89267154).
The upstream README describes setup and hardware checks. That upstream
revision contains no license file.

## Festival research

The [research overview](docs/README.md) links to the GNIST trailer reference,
the annotated model, and the original Fusion LED strip specifications.

## GNIST walkthrough

Use Node 22 and run `npm ci`, `npm run build` and `npm run preview`.
Open [the production preview](http://localhost:4173/cph-lightfestival/).
For live editing use `npm run dev`. See [model notes, credits and checks](docs/walkthrough.md).
