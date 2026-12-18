/**
 * Shared chrome: the ARai mark and crest, the finale ("Let's build something" + contact), the footer (Anime
 * shelf, Reviews, credits) and the sub-page header. Server-rendered on every page that uses them.
 */
import { Link } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { impactFrame } from "@/lib/impact";
import { PERSON } from "@/lib/facts";
import { mailto, CONTACT_EMAIL } from "@/lib/contact";

/**
 * The mark (V69): his calligraphic A (a hairline stroke, a swash crossbar, a curled foot), ivory
 * turning lavender like the crest's lettering. Traced to vector from his own sample, so it stays sharp
 * at header and tab sizes. Same drawing in public/favicon.svg.
 */
const A_PATH =
  "M82.6 91.9 C84.2 91.6 85.5 91.1 86.6 90.5 C88.1 89.7 89.6 88.2 90.3 86.8 C90.8 85.9 90.9 85.3 90.9 84.0 C91.0 82.6 90.9 82.0 90.5 81.1 C90.3 80.8 89.7 79.9 89.6 79.9 C89.6 79.9 89.7 80.2 89.7 80.5 C89.8 81.1 89.7 82.9 89.6 83.5 C89.3 84.5 88.4 86.0 87.9 86.6 C87.7 86.7 87.4 87.0 87.0 87.2 C85.2 88.4 83.0 88.5 81.2 87.5 C79.8 86.8 78.7 85.7 77.5 84.0 C76.4 82.3 75.0 79.3 74.3 77.3 C74.1 76.9 73.9 76.1 73.7 75.6 C73.0 73.7 71.5 69.1 69.8 63.6 C69.5 62.8 69.2 61.9 69.1 61.7 C69.1 61.4 68.8 60.5 68.5 59.7 C68.3 58.9 68.0 58.0 67.9 57.8 C67.7 57.3 67.2 55.5 66.8 54.3 C66.7 54.0 66.5 53.4 66.4 53.0 C66.3 52.6 66.0 51.8 65.9 51.3 C65.7 50.8 65.6 50.3 65.5 50.1 C65.5 50.0 65.3 49.6 65.2 49.2 C65.1 48.9 65.0 48.4 64.9 48.1 C64.8 47.8 64.6 47.3 64.5 46.9 C63.7 44.2 63.5 43.3 63.4 43.1 C63.3 42.8 62.5 40.3 61.8 37.9 C61.6 37.4 61.5 36.9 61.4 36.8 C61.4 36.6 61.3 36.4 61.3 36.2 C61.2 35.9 60.7 34.5 60.1 32.4 C59.9 31.7 59.7 31.0 59.6 30.7 C59.5 30.5 59.2 29.7 59.0 29.0 C58.6 27.5 58.0 25.8 57.9 25.5 C57.8 25.4 57.7 25.1 57.6 24.8 C56.6 21.8 55.1 18.4 54.1 16.7 C53.9 16.4 53.7 16.1 53.7 16.1 C53.7 16.0 52.3 13.9 52.1 13.6 C50.4 11.7 49.1 10.6 47.4 9.7 C45.8 8.8 44.1 8.3 42.0 8.1 C40.9 7.9 40.6 7.9 39.5 8.0 C38.2 8.2 37.3 8.3 36.2 8.7 C36.0 8.7 35.8 8.8 35.6 8.8 C35.5 8.8 35.4 8.9 35.3 8.9 C35.3 9.0 35.0 9.1 34.6 9.2 C33.7 9.5 33.7 9.5 33.7 10.0 C33.8 10.6 33.9 10.6 34.4 10.5 C35.0 10.4 36.3 10.4 37.2 10.6 C40.1 11.1 42.1 12.8 43.6 15.9 C44.1 16.8 44.1 16.9 43.6 18.1 C43.5 18.5 43.3 19.0 43.2 19.3 C43.1 19.6 42.9 20.1 42.8 20.5 C42.6 20.9 42.3 21.7 42.1 22.4 C41.8 23.0 41.6 23.7 41.5 23.9 C41.3 24.4 40.7 26.1 40.4 26.9 C40.3 27.3 40.1 28.0 39.9 28.4 C39.7 28.8 39.5 29.4 39.5 29.7 C39.3 30.2 39.1 30.8 38.4 32.7 C38.2 33.2 37.9 34.0 37.8 34.4 C37.6 34.8 37.4 35.5 37.2 35.9 C37.1 36.3 36.8 37.0 36.7 37.4 C36.6 37.8 36.3 38.5 36.2 38.9 C36.0 39.3 35.9 39.7 35.8 39.9 C35.8 40.1 35.5 40.7 35.4 41.0 C35.3 41.1 35.2 41.4 35.1 41.7 C35.0 42.0 34.9 42.4 34.8 42.6 C34.7 42.8 34.5 43.3 34.4 43.8 C34.2 44.5 33.7 45.7 33.2 47.2 C33.0 47.6 32.8 48.1 32.8 48.4 C32.5 49.0 32.2 50.0 32.1 50.1 C32.1 50.1 31.4 50.1 30.7 50.1 C29.2 50.0 27.4 50.1 26.4 50.2 C25.0 50.4 23.8 50.7 22.8 51.1 C22.4 51.2 22.1 51.3 21.1 51.8 C20.5 52.1 19.3 52.8 18.7 53.3 C17.5 54.3 16.4 55.5 15.8 56.8 C14.8 58.8 14.6 61.6 15.5 63.4 C16.0 64.5 17.0 65.8 17.8 66.4 C18.4 66.8 19.7 67.3 20.1 67.3 C20.2 67.3 20.1 67.1 19.6 66.6 C18.8 65.7 18.1 64.5 17.8 63.5 C17.7 62.8 17.8 61.0 18.0 60.5 C19.0 57.4 21.9 55.3 26.4 54.5 C27.8 54.3 30.7 54.1 30.7 54.3 C30.7 54.3 30.6 54.7 30.4 55.1 C30.3 55.5 30.1 56.1 30.0 56.3 C29.9 56.6 29.7 56.9 29.7 57.0 C29.7 57.1 29.5 57.5 29.4 57.8 C29.3 58.2 28.9 59.2 28.6 60.1 C28.3 60.9 28.0 61.8 27.9 62.0 C27.8 62.2 27.6 62.7 27.5 63.2 C27.3 63.6 27.2 64.0 27.1 64.1 C27.1 64.3 26.9 64.7 26.8 65.1 C26.6 65.5 26.4 66.2 26.3 66.6 C25.5 68.8 25.3 69.3 25.1 69.7 C25.0 70.0 24.8 70.4 24.7 70.7 C24.5 71.6 24.2 72.2 24.0 72.7 C23.9 72.9 23.7 73.3 23.7 73.5 C23.5 74.0 22.4 76.9 21.9 78.0 C19.3 84.2 16.1 87.7 12.2 89.1 C11.5 89.3 11.1 89.4 9.7 89.6 L9.1 89.7 L9.1 90.5 L9.1 91.4 L20.6 91.4 L32.1 91.4 L32.1 90.6 L32.1 89.7 L31.2 89.6 C29.0 89.3 27.8 88.8 26.7 87.8 C25.3 86.3 24.9 84.3 25.5 81.1 C25.7 79.5 26.6 76.7 28.2 72.2 C28.5 71.5 28.8 70.5 29.0 69.9 C29.2 69.4 29.5 68.5 29.7 67.9 C29.9 67.4 30.2 66.6 30.3 66.2 C30.5 65.8 30.8 64.7 31.1 63.9 C31.4 63.0 31.7 62.2 31.7 62.1 C31.8 62.0 31.9 61.7 32.0 61.5 C32.2 60.8 32.6 59.7 32.8 59.2 C32.9 58.9 33.0 58.6 33.1 58.5 C33.1 58.4 33.2 58.2 33.2 58.1 C33.3 57.9 33.5 57.4 33.7 56.8 C33.9 56.3 34.1 55.6 34.2 55.2 L34.4 54.5 L34.9 54.6 C36.0 54.7 37.0 54.9 38.8 55.5 C39.0 55.5 39.2 55.6 39.4 55.6 C40.1 55.8 42.5 56.7 43.4 57.1 C44.0 57.4 46.1 58.5 46.2 58.5 C46.3 58.6 46.6 58.8 47.0 59.0 C49.2 60.2 52.1 62.3 53.9 64.1 C54.3 64.4 54.7 64.7 54.8 64.8 C55.3 65.2 58.0 68.5 59.1 70.0 C59.9 71.1 61.5 73.5 61.8 74.1 C62.0 74.4 62.3 75.0 62.4 75.4 C63.2 77.7 63.6 78.5 64.3 79.9 C65.6 82.6 66.4 84.0 67.6 85.4 C68.7 86.9 70.2 88.3 71.8 89.4 C72.5 89.8 74.1 90.7 74.6 90.9 C74.7 90.9 75.1 91.1 75.3 91.2 C76.2 91.5 77.9 91.8 79.3 92.0 C79.8 92.1 82.0 92.0 82.6 91.9 Z M58.8 64.6 C58.7 64.4 55.5 61.3 54.5 60.4 C50.7 57.0 46.2 54.2 42.0 52.5 C40.1 51.8 37.4 51.0 36.3 50.8 C35.9 50.7 35.8 50.7 35.9 50.4 C36.0 50.2 36.2 49.6 36.4 49.0 C36.5 48.7 36.8 47.9 37.1 47.2 C37.3 46.5 37.6 45.7 37.7 45.4 C37.8 45.2 38.0 44.6 38.1 44.2 C38.3 43.8 38.4 43.3 38.5 43.2 C38.5 43.1 38.7 42.7 38.8 42.2 C39.0 41.8 39.1 41.4 39.2 41.3 C39.2 41.1 39.5 40.5 39.7 39.8 C40.0 39.1 40.2 38.3 40.3 38.1 C40.4 37.9 40.5 37.6 40.5 37.5 C40.6 37.4 40.7 37.0 40.9 36.6 C41.0 36.2 41.2 35.5 41.4 35.2 C41.5 34.8 41.9 33.6 42.3 32.5 C42.7 31.3 43.2 30.0 43.4 29.4 C44.3 26.9 44.4 26.4 44.5 26.2 C44.5 26.1 44.8 25.4 45.0 24.7 C45.3 24.0 45.6 23.2 45.7 22.9 C45.9 22.3 46.0 22.2 46.1 22.6 C46.1 22.7 46.2 23.0 46.3 23.3 C46.6 24.3 47.9 28.5 48.2 29.4 C48.6 30.6 49.3 33.0 49.8 34.4 C49.9 34.9 50.1 35.4 50.1 35.6 C50.8 38.0 51.3 39.4 51.4 39.9 C51.5 40.1 51.7 40.6 51.8 41.0 C51.9 41.4 52.0 41.8 52.0 41.9 C52.1 42.0 52.2 42.5 52.4 43.0 C52.5 43.6 52.7 44.2 52.8 44.5 C53.0 44.9 53.4 46.3 54.2 48.8 C54.3 49.3 54.5 49.8 54.5 50.0 C54.6 50.1 54.6 50.3 54.7 50.5 C54.8 51.1 55.3 52.6 55.6 53.4 C55.7 53.8 55.9 54.5 56.0 54.8 C56.1 55.2 56.3 55.7 56.4 56.0 C56.5 56.2 56.7 56.9 56.8 57.4 C57.0 57.9 57.1 58.4 57.2 58.5 C57.2 58.7 57.3 59.1 57.4 59.4 C57.5 59.7 57.9 60.8 58.1 61.8 C58.4 62.7 58.7 63.7 58.8 64.0 C58.9 64.2 59.0 64.5 59.0 64.6 C59.0 64.7 59.0 64.8 59.0 64.8 C58.9 64.8 58.8 64.7 58.8 64.6 Z";

export function Emblem({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      className={`emblem ${className}`}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="arai-a" gradientUnits="userSpaceOnUse" x1="66" y1="8" x2="34" y2="92">
          <stop offset="0" stopColor="#f6f3ea" />
          <stop offset="0.48" stopColor="#e3dde8" />
          <stop offset="0.74" stopColor="#9c8fd3" />
          <stop offset="1" stopColor="#8174c8" />
        </linearGradient>
      </defs>
      <path fill="url(#arai-a)" fillRule="evenodd" d={A_PATH} />
    </svg>
  );
}

/**
 * The ARai crest (V69): his own painted crest of the worlds (the moon over the Himalayas, the ocean,
 * the Sahara's dunes, the Amazon's vine), cut out of its square so it sits on any page's night.
 */
export function Crest({ size = 160, className = "" }: { size?: number; className?: string }) {
  return (
    <img
      className={`crest ${className}`}
      src="/media/crest-256.webp"
      srcSet="/media/crest-256.webp 256w, /media/crest-512.webp 512w"
      sizes={`${size}px`}
      width={size}
      height={size}
      alt="The ARai crest: Abhishek Rai A, under a moon over mountains, sea, dunes and rainforest"
      loading="lazy"
      decoding="async"
    />
  );
}

/** "Let's build something": the end of each world. `place` names where it ends (the kicker). */
export function Finale({ place = "The river at night" }: { place?: string }) {
  // Impact frame (V67) as the card's words come into view; again only after they have left it.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const el = heading.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    let armed = true;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && armed) {
          armed = false;
          const r = e.boundingClientRect;
          impactFrame({ x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight });
        } else if (!e.isIntersecting) armed = true;
      },
      { threshold: 0.9 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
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
          <h2 ref={heading} id="finale-h" className="finale-type" aria-label="Let's build something">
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


export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-base">
        <div className="footer-brand">
          <Crest size={132} />
          <span>ABHISHEK'S WORLD</span>
        </div>
        <nav className="footer-links" aria-label="Footer">
          <Link to="/">Home</Link>
          <Link to="/resume">Résumé</Link>
          <Link to="/anime">Anime shelf</Link>
          <Link to="/reviews">Reviews</Link>
          <Link to="/credits">Credits</Link>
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
          copilot, and he says so. The worlds use free 3D models, music and recordings by other
          artists, all credited on the <Link to="/credits">credits page</Link>; the dunes, skies
          and water are drawn in code.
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
      <Crest size={112} className="slim-crest" />
      <nav className="slim-links" aria-label="Footer">
        <Link to="/resume">Résumé</Link>
        <Link to="/anime">Anime shelf</Link>
        <Link to="/reviews">Reviews</Link>
        <Link to="/credits">Credits</Link>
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
