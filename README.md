<div align="center">

# Abhishek's World

**The portfolio of Abhishek Rai A, an aspiring machine learning engineer in Mysuru, India.**<br>
It begins at the Big Bang, lands on Earth, and lets you pick a world to walk through.

[**Visit the site**](https://portfoli0.abhirai2006.workers.dev) &nbsp;·&nbsp;
[Résumé](https://portfoli0.abhirai2006.workers.dev/resume) &nbsp;·&nbsp;
[LinkedIn](https://www.linkedin.com/in/abhishek-rai-a-00067238b/) &nbsp;·&nbsp;
[GitHub](https://github.com/Abhirai2006)

![React 19](https://img.shields.io/badge/React-19-20232a?logo=react)
![three.js](https://img.shields.io/badge/three.js-WebGL-000000?logo=threedotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-f38020?logo=cloudflare&logoColor=white)

<img src=".github/readme/globe.webp" alt="Earth seen from space, with a list of four worlds to choose from" width="100%">

</div>

## Looking for ML internships

|                  |                                                                                                                                                                                                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Studies**      | B.E. in Artificial Intelligence and Machine Learning, Mysore University School of Engineering, 2024–2028. GPA 9.44 out of 10                                                                                                                                                                |
| **Internship**   | Core AI & ML intern, Bluemind Solutions, August to September 2026                                                                                                                                                                                                                           |
| **Main ML work** | [Customer Churn Intelligence System](https://github.com/Abhirai2006/telco-churn-intelligence-system): LightGBM, 0.847 ROC-AUC on held-out data, catches 72% of the customers who leave. [Try it](https://portfoli0.abhirai2006.workers.dev/projects/customer-churn-intelligence-system#try) |

In a hurry? Every world on the site has an **In 30 seconds** button.

## The worlds

Scroll moves the camera. Each world tells the same story in nine chapters, with its own light, weather, animals and sound.

<table>
  <tr>
    <td width="50%"><a href="https://portfoli0.abhirai2006.workers.dev/amazon"><img src=".github/readme/amazon.webp" alt="Fireflies in front of a forest waterfall at dusk"></a><br><b>Amazon rainforest</b><br>From the canopy down to a waterfall at night.</td>
    <td width="50%"><a href="https://portfoli0.abhirai2006.workers.dev/sahara"><img src=".github/readme/sahara.webp" alt="Low sun over an oasis pool with date palms"></a><br><b>Sahara</b><br>One day in the dunes, from dawn to the stars.</td>
  </tr>
  <tr>
    <td><a href="https://portfoli0.abhirai2006.workers.dev/mariana"><img src=".github/readme/mariana.webp" alt="A small fishing boat flying a straw-hat flag, seen half under water"></a><br><b>Mariana Trench</b><br>One dive, from the surface to the deepest place in the sea.</td>
    <td><a href="https://portfoli0.abhirai2006.workers.dev/everest"><img src=".github/readme/everest.webp" alt="Geese flying over a turquoise lake below snowy peaks"></a><br><b>Mount Everest</b><br>A flight through the real Everest region, to sunrise on the summit.</td>
  </tr>
</table>

<details>
<summary><b>More pictures</b></summary>
<br>

|                                                                                            |                                                                                                |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| ![A spiral galaxy](.github/readme/galaxy.webp)                                             | ![Stones of the asteroid belt with the Sun and a comet behind](.github/readme/belt.webp)       |
| The opening: our galaxy                                                                    | Flying through the asteroid belt                                                               |
| ![An anglerfish lit by its own lamp in black water](.github/readme/deep.webp)              | ![Yaks carrying loads past prayer flags below a wall of snowy peaks](.github/readme/yaks.webp) |
| Two thousand metres down in the trench                                                     | A yak caravan below Lhotse                                                                     |
| ![A short summary of Abhishek's studies, internship and work](.github/readme/summary.webp) |                                                                                                |
| The 30-second summary                                                                      |                                                                                                |

</details>

### How the site fits together

```mermaid
flowchart LR
  A["Big Bang<br/>/"] --> B["Milky Way"] --> C["Solar system"] --> D{{"Choose a world"}}
  D --> E["Amazon<br/>/amazon"]
  D --> F["Sahara<br/>/sahara"]
  D --> G["Mariana Trench<br/>/mariana"]
  D --> H["Everest<br/>/everest"]
  E & F & G & H --> I["Case studies<br/>/projects/..."]
  E & F & G & H --> J["Contact and résumé"]
```

## What makes it interesting

- **It reads without 3D.** The whole story is server-rendered HTML. No JavaScript, no WebGL, or reduced motion turned on? You still get every word.
- **It fits the device.** The site checks the graphics chip, screen and memory, then picks full 3D, a lighter version, or a light page that tells the same story in pictures from the worlds, well under a megabyte each. If frames come too slowly, it lowers its own resolution.
- **Everest is real ground.** The mountains come from the Copernicus elevation survey, coloured with Sentinel-2 satellite pictures. You fly between the stops, and a test checks that no flight comes near a hillside.
- **The dive goes all the way down.** Each animal is met at a depth where it has been found, and the vent chimney is modelled on a real one, 3,292 m deep, by the team that explored it.
- **Nature is checked.** Captions only claim what a source supports, and tests guard the numbers in them.
- **The camera behaves like a lens.** It has focus, depth of field and straight, level moves.
- **A field journal you can page through.** The [journal](https://portfoli0.abhirai2006.workers.dev/journal) is a book of the four worlds and the main projects. Drag a page and it bends and turns. There is a magnifying glass for the pictures.
- **The anime page is a shop you can walk into.** Sixty titles as boxes and figures in a small Tokyo figure shop. Pick one up to see how far I got, then look through the manga wall.
- **Real sound.** Music and field recordings follow the scroll. They stay off until you turn them on.

### What happens when a page opens

```mermaid
flowchart TD
  V["Visitor opens a world"] --> W["Cloudflare Worker<br/>renders the full story as HTML"]
  W --> R["Readable at once"]
  R --> T{"What can this<br/>device handle?"}
  T -->|"no WebGL 2, reduced motion,<br/>or software graphics"| S["Still page"]
  T -->|"phone, low memory<br/>or built-in graphics"| L["Lite 3D"]
  T -->|"everything else"| H["Full 3D"]
  L --> P["Scroll position"]
  H --> P
  P --> C["Camera and focus"]
  P --> A["Animals, light and weather"]
  P --> M["Music and sound"]
  P --> X["Captions"]
```

## The churn model, checked in TypeScript

The capstone's LightGBM model is exported from Python and rebuilt in TypeScript, including the TreeSHAP explanations. The tests run all 1,409 held-out customers through both, and every probability must match to within 0.000001.

```mermaid
flowchart LR
  A["Capstone repo<br/>LightGBM, scikit-learn"] --> B["ml/export_churn.py<br/>stops if the published<br/>scores don't come out"]
  B --> C["model.json<br/>150 trees"]
  B --> D["test-set.json<br/>1,409 customers"]
  C --> E["src/lib/churn<br/>TypeScript version"]
  D --> F["Tests compare<br/>the two"]
  E --> F
```

[**Try the model**](https://portfoli0.abhirai2006.workers.dev/projects/customer-churn-intelligence-system#try): watch all 1,409 test customers line up by risk and see who really left, then change one customer's details, see the score and the reasons, and move the line where the model starts to flag people. It runs in your browser. How the export works is in [`ml/README.md`](ml/README.md).

## Projects

| Project                                | What it is                                                                        | Links                                                                                                                                                                        |
| -------------------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Customer Churn Intelligence System** | Finds customers about to leave, and why                                           | [Case study](https://portfoli0.abhirai2006.workers.dev/projects/customer-churn-intelligence-system) · [Code](https://github.com/Abhirai2006/telco-churn-intelligence-system) |
| **MUSE Students Voice**                | Anonymous complaints that become official once enough verified students back them | [Live](https://muse-studentsvoice.lovable.app/) · [Code](https://github.com/Abhirai2006/MUSE-Students-Voice)                                                                 |
| **Arthra**                             | Money tracking built for India                                                    | [Live](https://arthrafin-7qakibfj.manus.space/) · [Code](https://github.com/Abhirai2006/arthra)                                                                              |
| **Ro-Bio**                             | A robotics club website with a robot arm you can drive                            | [Live](https://ro-bio.hub-muse.workers.dev/) · [Code](https://github.com/Abhirai2006/Ro-Bio)                                                                                 |
| **Earth & Ethos**                      | A paid website for an architecture studio                                         | [Live](https://portfolio.earth-and-ethos.workers.dev/) · [Code](https://github.com/Abhirai2006/earth-and-ethos)                                                              |

<details>
<summary><b>Seven more</b></summary>
<br>

| Project                  | What it is                                          | Links                                                                                                              |
| ------------------------ | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| O(patience)              | Five sorting algorithms, raced, sounded and quizzed | [Live](https://sort-visually-abhirai2006.lovable.app/) · [Code](https://github.com/Abhirai2006/sorting-visualizer) |
| Binary Search Visualizer | Watch O(log n) happen, one halving at a time        | [Live](https://binarysearch-abhirai.netlify.app/) · [Code](https://github.com/Abhirai2006/Binary_Search)           |
| Ittige                   | Plastic waste into paving blocks                    | [Live](https://ittige.vercel.app/) · [Code](https://github.com/Abhirai2006/ittige)                                 |
| Git & GitHub Viva Prep   | Flashcards, a quiz and real Git errors to debug     | [Live](https://git-github-by-abhirai2006.netlify.app/) · [Code](https://github.com/Abhirai2006/git-and-GitHub)     |
| IV Sem Lab Programs      | Lab programs in OS, C++, DAA and graph algorithms   | [Code](https://github.com/Abhirai2006/IV-semester-lab-programs)                                                    |
| C++ Console Mini-Suite   | Three console programs for OOP and input validation | [Code](https://github.com/Abhirai2006/Console-mini-projects)                                                       |
| Wonderland               | A birthday gift you unwrap, made for a phone        | [Live](https://liliput-birthday.lovable.app/)                                                                      |

</details>

## Built with

|                   |                                                          |
| ----------------- | -------------------------------------------------------- |
| **App**           | TanStack Start, React 19, TypeScript, Vite, Tailwind CSS |
| **3D and motion** | three.js with custom shaders, GSAP ScrollTrigger, Lenis  |
| **Data**          | Supabase for reviews and anime recommendations           |
| **Hosting**       | Cloudflare Workers                                       |
| **Checks**        | Bun tests, ESLint, a Playwright smoke test               |

## Run it yourself

You need [Bun](https://bun.sh).

```bash
git clone https://github.com/Abhirai2006/portfolio-v5.git
cd portfolio-v5
bun install
bun run dev
```

Then open http://localhost:8080. The four worlds and the case studies need no keys. Reviews, anime recommendations and the AI anime picker do: copy `.env.example` to `.env` and fill in your own values.

| Command         | What it does                                                                                             |
| --------------- | -------------------------------------------------------------------------------------------------------- |
| `bun run dev`   | Starts the site on port 8080                                                                             |
| `bun run test`  | Runs the tests                                                                                           |
| `bun run build` | Makes the production build                                                                               |
| `bun run lint`  | Checks the code style                                                                                    |
| `bun run smoke` | Opens pages at four widths, with and without JavaScript. Needs the site running and Playwright installed |

**Handy while working:** add `?p=3.85` to a world's address to hold one moment, or `?tier=lite`, `?tier=high` or `?tier=static` to force a version.

<details>
<summary><b>Where things are</b></summary>

```text
src/
  cosmos/         the opening: Big Bang, galaxy, solar system, globe
  forest/         the Amazon, and the lens and effects every world shares
  sahara/         the Sahara
  trench/         the Mariana Trench
  everest/        Mount Everest
  components/     the page around each world, and its plain HTML story
  routes/         one file for each page
  components/still/  the light version, made of pictures
  lib/            facts, projects, credits, sound moments, device check
  lib/churn/      the churn model in TypeScript
ml/               exports the model from Python
public/3d/        models, scans and ground maps
public/audio/     music and recordings
supabase/         database setup
tests/            tests, including the ones that keep the captions honest
```

</details>

## Credits

The worlds use 3D models, scans, music and recordings by many other artists, under CC0 and Creative Commons Attribution licences. Each one is named, with a link and its licence, on the [credits page](https://portfoli0.abhirai2006.workers.dev/credits).

The ML and algorithm work is Abhishek's. The web layer was built with AI as a copilot.

This repo has no licence of its own yet, so please ask before reusing the code. The models, music and pictures keep their own licences.

<div align="center">
<br>

**"Building cool stuff, one algorithm at a time."**

[Say hello on LinkedIn](https://www.linkedin.com/in/abhishek-rai-a-00067238b/)

</div>
