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

| BTF-Lighting variant                                                                                          |                  Addressable pitch | Active length for 70 pixels |
| ------------------------------------------------------------------------------------------------------------- | ---------------------------------: | --------------------------: |
| [24 V, 784 LED/m](https://www.btf-lighting.com/products/fcob-ws2814-rgbw-addressable-led-strip-784leds)       | 14 segments/m (about 71.4 mm each) | **5.0 m**, working estimate |
| [24 V, 896 LED/m](https://www.btf-lighting.com/products/fcob-ws2814-rgbw-addressable-led-strip-dc24v-896leds) |       16 segments/m (62.5 mm each) |                 **4.375 m** |

Use 70 pixels for gameplay and keep the physical strip length distinct from
the trailer length. The 5.0 m working estimate describes the Fusion strip.
The fixture layout and available mounting span for Copenhagen are still to
be confirmed.

## Copenhagen line and tubes

The proposal uses WS2811 FCOB strip with **100 mm control groups**, the
630 LED/m board below. The same 70 game pixels then cover **7.0 m** without
any change to the game.

The outline takes 85 of the 87 reused tubes. Each is 0.62 m long and carries
six groups, or 510 addresses in all. WS2811 needs about 30 µs per address at
800 kHz, so all of them on one data line take 15 ms per frame. Split them over
at least two outputs, apart from the game line.

## Appearance of the proposal

[BTF-Lighting’s WS2811 RGB FCOB specifications](https://www.btf-lighting.com/products/fcob-ws2811-rgb-addressable-led-strip-630-720leds)
list the 630 LED/m board at 10 mm wide with 100 or 71 mm control groups.
The 720 LED/m board is 12 mm wide with 50 mm groups. The 71 mm option is
close to the 71.4 mm pitch assumed here. The exact Fusion hardware remains
unconfirmed. The WS2811 examples are RGB, while Fusion configures RGBW.

The [satin-covered extrusion photo](https://www.led-konzept.de/LED-Alu-Profil-E-schwarz-200cm-inkl-Abdeckung-satiniert-zum-Einschieben)
and [diffuser comparison](https://www.beeslighting.com/blogs/ideas-advice-blog/led-channel-guide-for-strip-lights)
inform the soft, continuous line. The study assumes a 10 mm luminous opening
in a 22 mm channel. Board width alone cannot establish the opening, optical
transmission or scattering radius. Check a sample under the intended cover.

The simulator keeps each address’s raw RGB output. The projected strip
blends the outer 16% of each group with its neighbour, leaving the central
68% uniform. A soft halo surrounds the core. Adjacent groups of the same
colour meet without gaps. Unlit groups show the unpowered cover.
