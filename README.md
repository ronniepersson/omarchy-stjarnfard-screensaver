# Stjärnfärd

A pixel-art screensaver for [Omarchy](https://omarchy.org). You are on a spaceship that never
arrives: out of faster-than-light, a look around, and on to the next place. "Stjärnfärd" is Swedish
for a journey among the stars.

![Saturn, the Milky Way, Cygnus X-1, a ringworld, a type IV civilization, an orbital ring, the Pillars of Creation, the Crab Nebula and a power plant around a black hole](preview.webp)

Every journey is different. A stop takes about a minute and a half, and is one of these:

- **Star systems made up on the way**, from 21 kinds of stars (red dwarfs to magnetars and black
  holes) and planets that follow from how much light they get.
- **Real systems:** the Solar System, 29 well-known stars, and 214 systems with 633 planets that have
  been found.
- **Civilizations**, from von Neumann probes that double while you watch, by way of orbital rings,
  Dyson swarms and ringworlds, to a Kardashev type IV that rewrites the laws of nature. Some are ruins.
- **Deep space:** nebulae, galaxies, collisions, clusters, quasars, a gravitational lens, and a
  supernova that goes off in front of you. 33 of them are real places.

## Install

```sh
omarchy screensaver install https://github.com/ronniepersson/omarchy-stjarnfard-screensaver
```

It needs an Omarchy with screensavers to pick from (**Appearance > Screensaver**). That came to the
`quattro` branch on 25 December 2026, after 4.6.3. It also needs a GPU. There is nothing else to
install, and it uses no network.

To remove it: `omarchy screensaver remove stjarnfard`

## Language

The text on the screen is in your system's language if it is Arabic, Chinese (simplified), English, French,
German, Hindi, Japanese, Portuguese, Spanish or Swedish, and otherwise in English. To choose for yourself, put a
file named `Language.qml` in `~/.config/omarchy/screensavers/stjarnfard/`, with `"ar"`, `"zh"`, `"en"`,
`"fr"`, `"de"`, `"hi"`, `"ja"`, `"pt"`, `"es"` or `"sv"` in it. Updates leave it alone.

```qml
import QtQml
QtObject { property string language: "sv" }
```

The translations were made by an AI, and no native speaker has read them yet. Corrections are very
welcome: each language is a file in `words/`.

## What is real and what is not

- At real places no planets, moons or civilizations are made up. What the surface of a planet looks
  like is a guess, and the screen says so. Nebulae and galaxies have simplified shapes.
- Sizes and distances are squeezed together so that there is something to see, and rare stars are far
  more common than they should be.
- Planets and their stars are from the [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu).
  Most distances to nebulae and galaxies are from Wikipedia. Some values for well-known stars, and some
  of the facts on the screen, have not been checked against a source. Corrections are welcome.

## What it costs

About 2% of one CPU core on an Apple M3 Pro. The heaviest nebulae draw about 1.5 W more there than
Medusa, the screensaver that comes with Omarchy. It has not been tried on other GPUs.

## Trying things out

Three properties at the top of `Screensaver.qml` pick what you see:

| Property | |
|---|---|
| `only` | One thing only: a kind of star (`"M"`, `"hole"`), `"real:SOLEN"`, `"civ:two:ring"`, `"deep:spiral"` |
| `seed` | The same journey every time |
| `skip` | Start this many seconds into the journey |

Then `omarchy agent look screensaver stjarnfard` shows it in a window and measures the CPU it uses.

Names are the Swedish ones here, whatever the language: `SOLEN` is the Sun.

`universe.js` makes the places and the route, `hosts.js` holds the real systems, and each kind of thing
has a shader of its own. All text is written in Swedish there, and `words/line.js` turns each finished
line into the language on the screen with the help of a file such as `words/en.js`.

## License

[MIT](LICENSE). The fonts in `fonts/` are made from Fusion Pixel Font, Devanagari Pixel and Unixel, and are
under the [SIL Open Font License](fonts/OFL.txt).
