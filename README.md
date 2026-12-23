# The Espresso Lab

An interactive 3D coffee bar. A customer walks up and orders. You make the decisions, and a tiny barista grinds, tamps, pulls the shot, froths the milk, adds syrup, pours the art and serves it. Then the customer tastes it and tells you what they think.

- **Customers.** Six people, each with a drink and a wish or two: oat milk, a dark roast, not too sweet, a tulip on top. Get it right for five hearts and a tip.
- **12 drinks.** Hot: espresso, Americano, cappuccino, flat white, latte, mocha. Cold: iced Americano, iced latte, iced caramel macchiato, iced mocha, espresso tonic, shakerato.
- **6 beans.** Yirgacheffe, Nyeri, Huila, Chikmagalur, Cerrado and Mandheling, from light to dark roast. Each one changes the physics as well as the tasting notes.
- **4 milks and 6 syrups.** Froth by hand or let the barista guide the wand.
- **A brew bar.** South Indian filter coffee, moka pot, French press, Chemex, V60, AeroPress and cold brew. Grind, pour, wait and press by hand, or switch to auto-pilot and watch. You can take over at any step.
- **Close-ups with sound.** The hand grinder is filmed from three angles, with crunching beans, pouring water and drips made in code.
- **Coffee art.** Choose a heart, tulip or rosetta, or pour your own.
- **A cue to stop.** The panel shows what to wait for, then says "Stop now". Behind the machine, a giant bean opens as the shot nears its sweet zone.
- **Relax mode.** No scores and a slower pace, with rain, café murmur and soft music, all made in code.
- **A tip jar.** Spend tips on plants, lamps, cups, wall colours, and the barista's clothes and hair.
- **An opening film.** Drawn live in 3D, not a video file. It plays by itself; scroll, swipe or use the arrow keys to move through it. On a first visit only, and you can skip it.
- **One question at a time.** The bar takes one side of the screen and a quiet panel holds the next decision. Tap the line under it for a short lesson, or **Details** for everything else.

React 19, TypeScript, Vite, React Three Fiber, Tailwind CSS 4 and Zustand. Everything is generated in code, including the barista: no downloaded 3D models, textures or audio files.

**[Play it in your browser](https://juhishaw.github.io/espresso-lab/)**

![The opening film: a tiny barista grinds coffee while beans jump out of the hopper](media/screenshot-intro.jpg)

![Pulling a shot: the giant bean opens as the coffee nears its sweet zone](media/screenshot-shot.jpg)

## Setup

Needs Node 22.12 or newer.

```bash
nvm use
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm test` | Run the tests |
| `npm run lint` | Lint with oxlint |
| `npm run build` | Type-check, then build to `dist/` |
| `npm run preview` | Serve the production build |

`dist/` is a static site, so it runs on any static host. Every push to `main` is tested and published to GitHub Pages. Add `?simple` to the URL to see the 2D view that weak devices get.

## How the brew bar works

Each brewer is a list of steps in [`src/model/brew.ts`](src/model/brew.ts). A step either plays once, or counts up until you stop it: grams poured, minutes steeped. The dock, the barista and the 3D brewers all read that same list, so a new brewer needs a list, a model of the pot, and no new screens. The score starts at 100 and drops for a wrong grind or a missed target, and the biggest miss becomes the tip.

## How the extraction model works

The model lives in [`src/model/extraction.ts`](src/model/extraction.ts). It is a pure function, `stepShot(state, recipe, dt)`, called 60 times per simulated second. The relationships are real physics; the constants are tuned so that a textbook recipe gives a textbook shot. It is a teaching toy, not a lab instrument.

Each bean scales two of these numbers: how fast it dissolves and how easily water passes through. A light roast needs hotter water; a dark roast needs cooler. A test checks that every bean's suggested recipe makes a God Shot.

**1. Wetting.** Water fills the dry puck, about 1.15 g per gram of coffee. Nothing reaches the cup until it is full. Pre-infusion holds 3 bar for the first 6 seconds.

**2. Flow (Darcy's law).**

```
flow = permeability × pressure ÷ (viscosity × puck depth)
```

| Term | Depends on | Effect |
| --- | --- | --- |
| Permeability | Grind size, squared | Finer means much slower |
| Pressure | `P · e^(−P/14)` | More pressure also squeezes the puck, so the gain levels off |
| Viscosity | Temperature (Vogel equation) | Hotter water is thinner and slightly faster |
| Puck depth | Dose | A bigger dose is slower |

Flow also rises during the shot as coffee dissolves and the puck opens up.

**3. Dissolution.** Extraction moves towards a 28% ceiling at a rate set by surface area (grind), temperature and flow:

```
dE/dt = k · (ceiling − E)
```

**4. Channelling.** Fine grinds and high pressure punch holes through the puck. Water then runs faster but touches less coffee, which lowers the ceiling. Pre-infusion cuts this risk by three quarters.

### Verdict and score

| Extraction | Verdict | Taste |
| --- | --- | --- |
| Below 18% | Under-extracted | Sour |
| 18–22% | Balanced | Sweet |
| Above 22% | Over-extracted | Bitter |

The score is 35 points for ratio, 35 for time and 30 for extraction. A **God Shot** needs all three: ratio within 0.1 of 1:2, 25–30 seconds, and a balanced extraction.

To get your first one, press **Use this** on the Espresso step to load the bean's suggested recipe.

For milk drinks, the final score is 65% shot and 35% milk.

### What the customer thinks

[`src/model/customers.ts`](src/model/customers.ts) starts from the drink's score, takes off a heart for each wish you missed, and caps the wrong drink at two. A test makes 2,000 random orders and checks that every one can earn five hearts.

## How the milk model works

[`src/model/milk.ts`](src/model/milk.ts) splits steaming into the two jobs a barista does. **Stretch** holds the tip at the surface to add air. **Swirl** drops it lower to break big bubbles into fine ones. Steam heats the milk the whole time, and air added after about 40 °C makes coarse foam. The target is 55–65 °C, with a different amount of foam for each drink. Skimmed milk foams fastest and almond slowest.

## How latte art works

![The verdict: a customer gives a cappuccino with a heart five out of five](media/screenshot-latte.jpg)

[`src/latte/milkSim.ts`](src/latte/milkSim.ts) uses the equation behind paper marbling. A drop of milk with radius `r` landing at `c` pushes every point `p` outward, preserving area:

```
p' = c + (p − c) · √(1 + r² / |p − c|²)
```

It runs backwards for each pixel: find where the colour came from, then sample there. Each new pour also carries a thin ring of crema, which draws the line between tulip layers. A fast sweep adds no milk and only drags the surface, so it cuts. The barista's pour runs the same simulation, frame by frame, on the drink in the 3D scene.

The guide score compares your cup with a reference poured by the same simulator using ideal technique. It gives most weight to the areas where the pattern differs from a plain round blob, so a blob scores around 40.

## How the people work

- **The barista.** [`act.ts`](src/scene/act.ts) works out what the tiny barista should be doing from the state of the game: where to stand, where each hand goes and what face to pull. [`MiniBarista.tsx`](src/scene/MiniBarista.tsx) springs towards it.
- **One body for everyone.** [`Folk.tsx`](src/scene/Folk.tsx) is the shared character: jointed arms and legs that reach for real points, and feet that stay planted while walking. The barista and the customers differ only in skin, hair and clothes.
- **Movement.** [`poses.ts`](src/scene/poses.ts) holds keyframes for the hands and tools.
- **The opening film.** [`WakeScene.tsx`](src/scene/WakeScene.tsx) works everything out from one clock, so it runs forwards and backwards. [`Lens.tsx`](src/scene/Lens.tsx) blurs the café behind by drawing it small and separately.
- **Timing.** [`director.ts`](src/store/director.ts) plays one action at a time and then calls the next step, so the order still works without the 3D view.

## Architecture

```
src/
  brand.ts        Name, nameplate and 3D colours
  index.css       Design tokens: UI colours and fonts
  model/          Extraction, milk, beans, drinks, customers, scoring. Pure, no React
  store/          The shot, the order, and what each button makes the barista do
  scene/          The 3D scene, lazy-loaded as its own chunk
  latte/          Milk simulation, guides, art on the cup, the pour-it-yourself screen
  ui/             The dock, quick controls, detail panels, dialogs
  i18n/           English and Hindi text, and the lessons
  audio/          Synthesised pump and hiss
```

Decisions worth explaining:

- **Two speeds of state.** The simulation writes to a plain `live` object 60 times a second, and the 3D scene reads it inside `useFrame`. React only gets a snapshot ten times a second, for the numbers and the graph. Animation never triggers a React render.
- **The simulation does not depend on the 3D scene.** `shotRunner` owns the clock, so the app still works in the 2D fallback.
- **Fixed time step.** The same recipe gives the same shot at 30 fps or 120 fps. A test checks this.
- **The stream is one mesh.** A vertex shader shapes a tube into a cone, a ribbon and a falling tail. Steam is one camera-facing quad with a noise shader.
- **Quality adapts.** Resolution is capped at 1.5× and drops if the frame rate does, then recovers.

## Rebrand it: "Caffeine Drug"

1. **Name.** In `src/brand.ts`, change `name` and `machinePlate`:
   ```ts
   name: { en: 'Caffeine Drug', hi: 'कैफ़ीन ड्रग' },
   machinePlate: 'CAFFEINE DRUG',
   ```
   Also update `<title>`, the descriptions, and the link preview address and image in `index.html`. If you change `storageKey`, change the matching key in the small script in `index.html`.
2. **3D machine.** In the same file, `scene` sets the enamel, metal trim and wood colours.
3. **UI colours.** Edit the variables at the top of `src/index.css`. There is one set per theme. Keep body text at 4.5:1 contrast and control outlines at 3:1.
4. **Fonts.** Install a font (for example `npm i @fontsource/your-font`), import it in `src/main.tsx`, and put it first in `--font-display` or `--font-body`. Keep a Devanagari font in the list for Hindi.
5. **Icon.** Replace `public/favicon.svg`.
6. **Cafe lighting.** `MOODS` in `src/scene/Cafe.tsx` holds the counter and light colours for each theme. The wall is `--wall` in `src/index.css`.

## Accessibility

Built to WCAG 2.2 AA. Automated axe-core checks found no violations on any step in either theme, but it has not been tested with real screen reader users.

- Everything works from the keyboard, including latte art (arrow keys and Space).
- Camera buttons turn and zoom the view. Scrolling never moves it.
- Screen readers hear milestones (start, first drops, result), not every tick of the timer.
- `prefers-reduced-motion` removes the walk, idle movement and camera glide, and calms the steam and stream.
- Sound is off on every visit until you turn it on or choose relax mode.

## Ideas to extend

- **More beans.** Add an entry to `src/model/beans.ts`. The menu, notes and tests pick it up.
- **Share a shot.** Encode the recipe in the URL so friends can try to beat it.
