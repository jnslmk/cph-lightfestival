# Fusion Pong LED strip

The pinned Fusion source configures **70 active RGBW addresses** and **four
muted RGB addresses** ahead of them. The Pong engine sets its strip length
from the active count, so its logical indices are **0–69**. The four muted
addresses are outside the active RGBW strip length.
[Upstream configuration](https://github.com/TimiOcean/toxic-game/blob/820f8844ee7aec1ccbb6368e7f77c7ad89267154/toxic_game.toml#L15-L24),
[Pong engine](https://github.com/TimiOcean/toxic-game/blob/820f8844ee7aec1ccbb6368e7f77c7ad89267154/toxic_game/engine/pong.py#L114)

## Physical length

BTF-Lighting lists the comparable addressable RGBW COB strip under **WS2814**.
The upstream code establishes the number of game pixels but leaves the
hardware SKU unspecified. Compute physical length by dividing 70 by the
number of individually addressable segments per metre.

| BTF-Lighting variant | Addressable pitch | Active length for 70 pixels |
| --- | ---: | ---: |
| [24 V, 784 LED/m](https://www.btf-lighting.com/products/fcob-ws2814-rgbw-addressable-led-strip-784leds) | 14 segments/m (about 71.4 mm each) | **5.0 m**, working estimate |
| [24 V, 896 LED/m](https://www.btf-lighting.com/products/fcob-ws2814-rgbw-addressable-led-strip-dc24v-896leds) | 16 segments/m (62.5 mm each) | **4.375 m** |

Use 70 pixels for gameplay and keep the physical strip length distinct from
the trailer length. The 5.0 m working estimate describes the Fusion strip.
The fixture layout and available mounting span for Copenhagen are still to
be confirmed.
