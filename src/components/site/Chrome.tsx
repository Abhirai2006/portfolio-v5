/**
 * Shared chrome: the AR emblem, the finale ("Let's build something" + contact), the footer (Anime
 * shelf, Reviews, credits) and the sub-page header. Server-rendered on every page that uses them.
 */
import { Link } from "@tanstack/react-router";
import { PERSON } from "@/lib/facts";
import { mailto, CONTACT_EMAIL } from "@/lib/contact";

/** Original monogram: an A and an R inked inside a ring, with circuit traces. */
export function Emblem({
  size = 40,
  draw = false,
  progress = 1,
  className = "",
}: {
  size?: number;
  draw?: boolean;
  progress?: number;
  className?: string;
}) {
  const len = 400;
  const dash = draw ? { strokeDasharray: len, strokeDashoffset: len * (1 - progress) } : undefined;
  return (
    <svg
      className={`emblem ${className}`}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="50" cy="50" r="44" strokeWidth="3" style={dash} />
      <circle cx="50" cy="50" r="37" strokeWidth="1" opacity="0.5" style={dash} />
      {/* "ARai": capitals A and R, then a lowercase a and i. */}
      <path d="M17 66 L28 34 L39 66 M21 55 H35" strokeWidth="4.5" style={dash} />
      <path d="M43 66 V34 H51 C59.5 34 60.5 50 51 50 H43 M51 50 L60 66" strokeWidth="4.5" style={dash} />
      <path
        d="M77 51 V66 M77 58.5 C77 54.4 73.6 51 69.5 51 C65.4 51 62 54.4 62 58.5 C62 62.6 65.4 66 69.5 66 C73.6 66 77 62.6 77 58.5"
        strokeWidth="4"
        style={dash}
      />
      <path d="M83 51 V66" strokeWidth="4" style={dash} />
      <circle cx="83" cy="44" r="2.4" fill="currentColor" stroke="none" />
      <path d="M50 6 V16 M50 84 V94 M6 50 H14 M86 50 H94" strokeWidth="2" style={dash} />
      <circle cx="50" cy="16" r="2.6" fill="var(--blue)" stroke="none" />
      <circle cx="86" cy="50" r="2.6" fill="var(--blue)" stroke="none" />
    </svg>
  );
}

/** "Let's build something": the end of each world. `place` names where it ends (the kicker). */
export function Finale({ place = "The river at night" }: { place?: string }) {
  return (
    <section id="contact" className="finale" aria-labelledby="finale-h">
      <div className="finale-inner">
        <figure className="finale-photo">
          <img
            src="/media/abhishek-portrait.jpg"
            alt={`${PERSON.name}, smiling, in a red shirt`}
            width={800}
            height={1050}
            loading="lazy"
            decoding="async"
          />
        </figure>
        <div className="finale-text">
          <p className="finale-kicker">
            {place} · {PERSON.name}
          </p>
          <h2 id="finale-h" className="finale-type" aria-label="Let's build something">
            <span>LET'S BUILD</span>
            <span>SOMETHING</span>
          </h2>
          <p className="finale-quote">"Building cool stuff, one algorithm at a time."</p>
          <div className="finale-cols">
            <p>
              <b>Looking for</b>
              <br />
              ML internships
            </p>
            <p>
              <b>Based in</b>
              <br />
              {PERSON.city}, India
            </p>
            <p>
              <b>Speaks</b>
              <br />
              {PERSON.languages.join(", ")}
            </p>
          </div>
          <div className="contact-panel" role="group" aria-label="Contact">
            <a className="btn-ink primary" href={mailto("internship")}>
              Email about an internship
            </a>
            <a className="btn-ink" href={PERSON.linkedin} rel="me noopener" target="_blank">
              LinkedIn
            </a>
            <a className="btn-ink" href={PERSON.github} rel="me noopener" target="_blank">
              GitHub
            </a>
            <Link className="btn-ink" to="/resume">
              Résumé
            </Link>
          </div>
          <p className="finale-mail">
            or write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </p>
        </div>
      </div>
    </section>
  );
}

/** CC BY 4.0 models used in the forest: each must be credited visibly (CREDITS.md has the details). */
const SCAN_CREDITS = [
  {
    what: "blue poison-dart frog",
    by: "Thomas Flynn",
    url: "https://sketchfab.com/3d-models/dendrobates-azureus-smoothie-3d-upload-aca98957a62c404aa8a82bd6ec53805c",
  },
  {
    what: "kapok tree",
    by: "Valery.Li",
    url: "https://sketchfab.com/3d-models/ceiba-pentandra-tree-9142b8f06e384f1c9554c9b10da79d2a",
  },
  {
    what: "blue morpho butterfly",
    by: "Qween",
    url: "https://sketchfab.com/3d-models/morpho-0f2f9980584749fda6875b8ef8617b98",
  },
  {
    what: "leaf-cutter ants",
    by: "pablocam360",
    url: "https://sketchfab.com/3d-models/ant-3d2c3ebb27f34bad80c2727421abf962",
  },
  {
    what: "hummingbird",
    by: "Animal Animator",
    url: "https://sketchfab.com/3d-models/hummingbird-rigged-6-animations-open-bill-d9b448ac1025485e843d54bebf35390a",
  },
  {
    what: "heliconia",
    by: "Meownster",
    url: "https://sketchfab.com/3d-models/heliconia-rostrata-bb7240aecc774cd388304b59dcdc7cdb",
  },
  {
    what: "earth mound",
    by: "Chaitanya Krishnan",
    url: "https://sketchfab.com/3d-models/termite-mound-1479964b7e2a4190b107a0d2e0bc2cf8",
  },
  {
    what: "bat",
    by: "ice9",
    url: "https://sketchfab.com/3d-models/bat-8719886cf8f645ca9d53d766976baf9c",
  },
  // The Sahara (V60).
  {
    // Its author asks for this credit and link.
    what: "fennec fox",
    by: "animalanimator.com",
    url: "https://animalanimator.com/free-3d-animated-fennec-fox/",
  },
  {
    what: "jerboa",
    by: "yanix",
    url: "https://sketchfab.com/3d-models/jerboa-6363f60e2f7c47cd8ac387469d63ca84",
  },
  {
    what: "dromedary",
    by: "planeta-elefante",
    url: "https://sketchfab.com/3d-models/dromedary-3e1ddd35d0f045ab84177f6f68678ef3",
  },
  {
    what: "dung beetle",
    by: "Erina eka syaharani",
    url: "https://sketchfab.com/3d-models/dung-beetle-scarabaeus-sacer-946087d0723744958019d559b71fa53c",
  },
  {
    what: "date palm",
    by: "evolveduk",
    url: "https://sketchfab.com/3d-models/date-palm-11acf710e6c149daa8d6fb8cdc5d087f",
  },
  {
    what: "fig tree",
    by: "Valery.Li",
    url: "https://sketchfab.com/3d-models/chinese-banyan-ficus-microcarpa-2a0dbcdf8f5d48f5ad79987c7a8170ce",
  },
  {
    what: "mahogany tree",
    by: "Maskable",
    url: "https://sketchfab.com/3d-models/mahogany-tree-model-49c224f1a46f46b48462b5c0c13022df",
  },
  {
    what: "mango tree",
    by: "stealth86",
    url: "https://sketchfab.com/3d-models/mango-tree-4b186052228d43d8b3fbb63213677de8",
  },
  {
    what: "old tree",
    by: "gelmi.com.br",
    url: "https://sketchfab.com/3d-models/old-tree-5793911821d04f73926ac4ab1d46727a",
  },
  {
    what: "jungle tree",
    by: "gelmi.com.br",
    url: "https://sketchfab.com/3d-models/jungle-tree-b760147faadf41eabb2bb6cb85274d8a",
  },
  {
    what: "palm tree",
    by: "Next Spring",
    url: "https://sketchfab.com/3d-models/realistic-palm-tree-4-free-917c18d6b2d04d33950dea6e20bc074f",
  },
  {
    what: "vines",
    by: "iGauravRajput",
    url: "https://sketchfab.com/3d-models/vine-branch-plants-3d-model-free-80957507d8274fa7a826a0aad0355590",
  },
  {
    what: "mossy branch scan",
    by: "ScanForgeFAB",
    url: "https://sketchfab.com/3d-models/tree-broken-mossy-branch-pbr-photogrammetry-free-d49fb529bcef4e2fbc03c4f5dd96b08f",
  },
] as const;

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-base">
        <div className="footer-brand">
          <Emblem size={44} />
          <span>ABHISHEK'S WORLD</span>
        </div>
        <nav className="footer-links" aria-label="Footer">
          <Link to="/">Home</Link>
          <Link to="/resume">Résumé</Link>
          <Link to="/anime">Anime shelf</Link>
          <Link to="/reviews">Reviews</Link>
          <a href={PERSON.github} rel="me noopener" target="_blank">
            GitHub
          </a>
          <a href={PERSON.linkedin} rel="me noopener" target="_blank">
            LinkedIn
          </a>
          <a href={PERSON.instagram} rel="me noopener" target="_blank">
            Instagram
          </a>
        </nav>
        <p className="honesty">
          The ML and algorithm work is his. The web layer of this site was built with AI as a
          copilot, and he says so. The worlds use 3D models and scans of real plants and animals by
          other artists, credited here; the dunes, skies and buildings are drawn in code.
        </p>
        <p className="honesty credits-line">
          3D models (
          <a
            href="https://creativecommons.org/licenses/by/4.0/"
            rel="noopener license"
            target="_blank"
          >
            CC BY 4.0
          </a>
          , resized and recompressed):{" "}
          {SCAN_CREDITS.map((c, i) => (
            <span key={c.url}>
              {c.what} by{" "}
              <a href={c.url} rel="noopener" target="_blank">
                {c.by}
              </a>
              {i < SCAN_CREDITS.length - 1 ? "; " : ". "}
            </span>
          ))}
          Pit viper and tree frog scans by{" "}
          <a
            href="https://sketchfab.com/3d-models/cc0-japanese-pit-viper-5ba0e26d08aa4228bcfee60d0c63cf6a"
            rel="noopener"
            target="_blank"
          >
            ffish.asia / floraZia.com
          </a>{" "}
          (CC0). Plants, bark, forest floor and sky from{" "}
          <a href="https://polyhaven.com/" rel="noopener" target="_blank">
            Poly Haven
          </a>{" "}
          (CC0). Music: &ldquo;Penumbra&rdquo; by{" "}
          <a
            href="https://www.scottbuckley.com.au/library/penumbra/"
            rel="noopener"
            target="_blank"
          >
            Scott Buckley
          </a>{" "}
          for the cosmos and &ldquo;Memories of Stone&rdquo; by{" "}
          <a
            href="https://www.scottbuckley.com.au/library/memories-of-stone/"
            rel="noopener"
            target="_blank"
          >
            Scott Buckley
          </a>{" "}
          for the forest, and &ldquo;And Then We Rest&rdquo; by{" "}
          <a
            href="https://www.scottbuckley.com.au/library/and-then-we-rest/"
            rel="noopener"
            target="_blank"
          >
            Scott Buckley
          </a>{" "}
          for the Sahara (all CC BY 4.0). Desert wind recorded on Fuerteventura by{" "}
          <a href="https://freesound.org/people/Benbojangles/sounds/457159/" rel="noopener" target="_blank">
            Benbojangles
          </a>{" "}
          and flowing sand by{" "}
          <a href="https://freesound.org/people/Vrymaa/sounds/825860/" rel="noopener" target="_blank">
            Vrymaa
          </a>{" "}
          (CC0). Rainforest recordings by{" "}
          <a
            href="https://freesound.org/people/felix.blume/sounds/676675/"
            rel="noopener"
            target="_blank"
          >
            Felix Blume
          </a>{" "}
          and{" "}
          <a
            href="https://freesound.org/people/Cl%C3%A9ment_Baudet/sounds/871624/"
            rel="noopener"
            target="_blank"
          >
            Cl&eacute;ment Baudet
          </a>{" "}
          (CC0). Frogs, wings, the dune's hum and other sound effects are made in code for this site. Planet, Moon
          and Earth maps:{" "}
          <a href="https://www.solarsystemscope.com/textures/" rel="noopener" target="_blank">
            Solar System Scope
          </a>{" "}
          (CC BY 4.0, from NASA data).
        </p>
      </div>
    </footer>
  );
}

/** Small header used on the sub-pages. */
export function PageNav() {
  return (
    <header className="page-nav">
      <Link to="/" className="hud-brand" aria-label="Abhishek's World: home">
        <Emblem size={34} />
        <span>ABHISHEK'S WORLD</span>
      </Link>
      <nav aria-label="Main">
        <Link to="/amazon">Story</Link>
        <Link to="/resume">Résumé</Link>
        <Link to="/anime">Anime</Link>
        <Link to="/reviews">Reviews</Link>
        <a href="/#contact">Contact</a>
      </nav>
    </header>
  );
}

/**
 * The home page's slim footer, under "Choose a world": links, the honesty line, and the credits
 * the cosmos needs (CC BY music and planet maps). No "Let's build" here; each world ends with its own.
 */
export function SlimFooter() {
  return (
    <footer className="slim-footer">
      <nav className="slim-links" aria-label="Footer">
        <Link to="/resume">Résumé</Link>
        <Link to="/anime">Anime shelf</Link>
        <Link to="/reviews">Reviews</Link>
        <a href={`mailto:${CONTACT_EMAIL}`}>Email</a>
        <a href={PERSON.github} rel="me noopener" target="_blank">
          GitHub
        </a>
        <a href={PERSON.linkedin} rel="me noopener" target="_blank">
          LinkedIn
        </a>
      </nav>
      <p className="slim-credits">
        {PERSON.name}. The ML work is his; the web layer was built with AI as a copilot. Music:{" "}
        &ldquo;Penumbra&rdquo; by{" "}
        <a href="https://www.scottbuckley.com.au/library/penumbra/" rel="noopener" target="_blank">
          Scott Buckley
        </a>{" "}
        (
        <a
          href="https://creativecommons.org/licenses/by/4.0/"
          rel="noopener license"
          target="_blank"
        >
          CC BY 4.0
        </a>
        ). Planet, Moon and Earth maps:{" "}
        <a href="https://www.solarsystemscope.com/textures/" rel="noopener" target="_blank">
          Solar System Scope
        </a>{" "}
        (CC BY 4.0, from NASA data). Sound effects are made in code for this site.
      </p>
    </footer>
  );
}

/** On every world page: a small globe button, top-left, back to the end of home ("Choose a world"). */
export function WorldsButton() {
  return (
    <Link to="/" hash="worlds" className="worlds-btn" aria-label="Back to all worlds">
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <circle cx="12" cy="12" r="9" />
        <ellipse cx="12" cy="12" rx="4" ry="9" />
        <path d="M3 12h18M5 7.5h14M5 16.5h14" />
      </svg>
      <span>All worlds</span>
    </Link>
  );
}

/** The waveform from his sketch: seven rounded bars, heights as drawn (CSS sways them while on). */
const WAVE = [
  [1.5, 4.2],
  [5.5, 7.2],
  [9.5, 4.7],
  [13.5, 5.8],
  [17.5, 9],
  [21.5, 5.8],
  [25.5, 4.6],
] as const;

export function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <svg
      className="cz-wave"
      data-on={on ? "1" : "0"}
      width="22"
      height="20"
      viewBox="0 0 27 20"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
    >
      {WAVE.map(([x, h]) => (
        <line key={x} x1={x} x2={x} y1={10 - h} y2={10 + h} />
      ))}
    </svg>
  );
}
