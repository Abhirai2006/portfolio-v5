/**
 * For someone in a hurry (V92): on the home page and in every world, a small row at the top with a
 * 30-second summary, the résumé, and a way past the scroll. The links work without JavaScript.
 */
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Link } from "@tanstack/react-router";
import { PERSON } from "@/lib/facts";
import { mailto } from "@/lib/contact";
import { PROJECTS } from "@/lib/projects";
import { WorldsButton } from "./Chrome";

const find = (slug: string) => PROJECTS.find((p) => p.slug === slug);
const CHURN = find("customer-churn-intelligence-system");
const RECALL = CHURN?.metrics.find((m) => /recall/i.test(m.label))?.value;
const AUC = CHURN?.metrics.find((m) => /ROC-AUC/i.test(m.label))?.value;
const IDS = find("muse-students-voice")?.metrics.find((m) => /verified/i.test(m.label))?.value;

export const SKIP_TO_WORLDS = "skip-to-worlds";

export function QuickBar({ place }: { place: "home" | "world" }) {
  const home = place === "home";
  const target = home ? "worlds" : "contact";
  const sheet = useRef<HTMLDialogElement>(null);
  const [past, setPast] = useState(false);

  // Nothing left to skip once we are there.
  useEffect(() => {
    const story = document.querySelector(home ? ".cosmos" : ".opening");
    const look = () => {
      setPast(!!story && story.getBoundingClientRect().bottom < innerHeight * 1.15);
    };
    look();
    addEventListener("scroll", look, { passive: true });
    // (The page is one screen tall until its story has started.)
    const grown = new ResizeObserver(look);
    if (story) grown.observe(story);
    return () => {
      removeEventListener("scroll", look);
      grown.disconnect();
    };
  }, [home]);

  const open = (e: MouseEvent) => {
    if (!sheet.current?.showModal || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    sheet.current.showModal();
  };
  const skip = (e: MouseEvent) => {
    if (home) {
      // The cosmos knows how to land at its own end; without it the link simply goes there.
      if (document.querySelector('.cosmos[data-on="1"]')) {
        e.preventDefault();
        dispatchEvent(new Event(SKIP_TO_WORLDS));
      }
      return;
    }
    const to = document.getElementById(target);
    if (!to) return;
    e.preventDefault();
    to.scrollIntoView({ behavior: "instant" });
  };

  return (
    <>
      <nav className="quickbar" aria-label="Quick links">
        {!home && <WorldsButton />}
        <a className="qb" href="/resume" onClick={open} aria-haspopup="dialog">
          <span className="qb-long">In 30 seconds</span>
          <span className="qb-short">30 sec</span>
        </a>
        <Link className="qb" to="/resume">
          Résumé
        </Link>
        <a className="qb qb-skip" href={`#${target}`} onClick={skip} hidden={past}>
          <span className="qb-long">{home ? "Skip to the worlds" : "Skip to the end"}</span>
          <span className="qb-short">Skip</span>
        </a>
      </nav>
      <dialog
        ref={sheet}
        className="brief"
        aria-labelledby="brief-h"
        data-lenis-prevent
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        <div className="brief-in">
          <h2 id="brief-h">{PERSON.name}</h2>
          <p className="brief-lead">
            {PERSON.role} in {PERSON.city}, India. Looking for {PERSON.seeking}.
          </p>
          <dl>
            <div>
              <dt>Studies</dt>
              <dd>
                {PERSON.degree}, {PERSON.university}, {PERSON.years}. GPA {PERSON.gpa} out of 10.
              </dd>
            </div>
            <div>
              <dt>Internship</dt>
              <dd>Core AI &amp; ML intern, Bluemind Solutions, August to September 2026.</dd>
            </div>
            <div>
              <dt>Best ML work</dt>
              <dd>
                <a href={`/projects/${CHURN?.slug}`}>{CHURN?.title}</a>: finds customers about to
                leave. {AUC} ROC-AUC on data it had never seen, and it catches {RECALL} of the
                people who leave. <a href={`/projects/${CHURN?.slug}#try`}>Try the model</a>.
              </dd>
            </div>
            <div>
              <dt>Also built</dt>
              <dd>
                <a href="/projects/earth-and-ethos">A paid website</a> for an architecture studio,
                and <a href="/projects/muse-students-voice">a campus complaints platform</a> with{" "}
                {IDS} verified student IDs.
              </dd>
            </div>
          </dl>
          <p className="brief-note">
            The ML work is his. The web layer of this site was built with AI as a copilot.
          </p>
          <div className="brief-go">
            <a className="brief-main" href={mailto("internship")}>
              Email about an internship
            </a>
            <a href="/resume">Résumé</a>
            <a href={PERSON.github} rel="me noopener" target="_blank">
              GitHub
            </a>
            <a href={PERSON.linkedin} rel="me noopener" target="_blank">
              LinkedIn
            </a>
          </div>
          <button type="button" className="brief-x" onClick={() => sheet.current?.close()}>
            Close
          </button>
        </div>
      </dialog>
    </>
  );
}
