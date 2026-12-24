import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  allGenres,
  progressOf,
  shelf,
  stateOf,
  totalEpisodes,
  type Anime,
  type State,
} from "@/data/anime";
import {
  addRecommendation,
  listRecommendations,
  moodSearch,
  searchCatalogue,
  voteRecommendation,
  type CatalogueHit,
  type Recommendation,
} from "@/lib/anime.functions";
import { markVoted, votedIds, voterKey } from "@/lib/voter";
import { AnimeShop } from "@/components/anime/AnimeShop";
import { PageNav, Footer } from "@/components/site/Chrome";
import { SITE } from "@/lib/site";

const OG_IMAGE = `${SITE}/media/anime-shop-card.jpg`;
const TITLE = "Abhi's anime shelf · Abhishek Rai A";
const DESC = `A small Tokyo figure shop in 3D, holding every anime Abhishek has watched: ${shelf.length} series and films, ${totalEpisodes.toLocaleString("en-US")} episodes. Walk in, pick one up, or recommend another.`;

export const Route = createFileRoute("/anime")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE}/anime` },
      { property: "og:image", content: OG_IMAGE },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "A small figure shop in Tokyo at night" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESC },
      { name: "twitter:image", content: OG_IMAGE },
    ],
    links: [{ rel: "canonical", href: `${SITE}/anime` }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: TITLE,
          description: DESC,
          url: `${SITE}/anime`,
          image: OG_IMAGE,
          author: { "@type": "Person", name: "Abhishek Rai A", url: SITE },
          mainEntity: {
            "@type": "ItemList",
            name: "Anime watched by Abhishek Rai A",
            numberOfItems: shelf.length,
            itemListElement: shelf.map((a, i) => ({
              "@type": "ListItem",
              position: i + 1,
              item: { "@type": a.film ? "Movie" : "TVSeries", name: a.title },
            })),
          },
        }),
      },
    ],
  }),
  component: ShelfPage,
});

const STATES: Record<State, string> = {
  finished: "Seen it all",
  watching: "Watching now",
  partway: "Part of the way",
};

function Progress({ a }: { a: Anime }) {
  if (a.film || a.episodes === null) return null;
  return (
    <span className="an-bar" aria-hidden="true">
      <i style={{ width: `${(a.watched / a.episodes) * 100}%` }} />
    </span>
  );
}

function Poster({ a }: { a: Anime }) {
  const [broken, setBroken] = useState(false);
  if (!a.poster || broken)
    return (
      <span className="an-noposter" lang="ja">
        {a.japanese}
      </span>
    );
  return (
    <img
      src={a.poster}
      alt=""
      loading="lazy"
      decoding="async"
      width={390}
      height={554}
      onError={() => setBroken(true)}
    />
  );
}

/** One anime, close up. It lies beside the figure in the shop, or over the list. */
function Details({ a, figure, close }: { a: Anime; figure: string | null; close: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (box.current && !box.current.open) box.current.showModal();
  }, []);
  return (
    <dialog
      ref={box}
      className="an-card"
      data-shop={figure !== null ? "1" : "0"}
      aria-labelledby="an-h"
      data-lenis-prevent
      onClose={close}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div className="an-in">
        <div className="an-poster">
          <Poster a={a} />
        </div>
        <div>
          <p className="an-ja" lang="ja">
            {a.japanese}
          </p>
          <h2 id="an-h">{a.title}</h2>
          {figure && <p className="an-figure">{figure}</p>}
          <p className="an-line">{a.line}</p>
          <p className="an-seen">
            <b>{STATES[stateOf(a)]}</b>
            {progressOf(a)}
            <Progress a={a} />
          </p>
          <p className="an-facts">
            {a.studio}, {a.year}
            <br />
            {a.genres.join(", ")}
          </p>
        </div>
        <button type="button" className="btn-ink" onClick={() => box.current?.close()}>
          {figure !== null ? "Put it back" : "Close"}
        </button>
      </div>
    </dialog>
  );
}

function ShelfPage() {
  const [kind, setKind] = useState<"all" | "series" | "films">("all");
  const [state, setState] = useState<State | null>(null);
  const [genre, setGenre] = useState("");
  const [open, setOpen] = useState<{ id: string; figure: string | null } | null>(null);
  const [mood, setMood] = useState("");
  const [moodIds, setMoodIds] = useState<string[] | null>(null);
  const [moodLine, setMoodLine] = useState("");
  const [moodBusy, setMoodBusy] = useState(false);
  const [moodError, setMoodError] = useState<string | null>(null);
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [mine, setMine] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<CatalogueHit[] | null>(null);
  const [pickHit, setPickHit] = useState<CatalogueHit | null>(null);
  const [recName, setRecName] = useState("");
  const [recNote, setRecNote] = useState("");
  const [recMsg, setRecMsg] = useState("");

  const askMood = useServerFn(moodSearch);
  const fetchRecs = useServerFn(listRecommendations);
  const castVote = useServerFn(voteRecommendation);
  const search = useServerFn(searchCatalogue);
  const add = useServerFn(addRecommendation);

  const loadRecs = useCallback(() => {
    fetchRecs({})
      .then(setRecs)
      .catch(() => setRecs([]));
  }, [fetchRecs]);

  useEffect(() => {
    loadRecs();
    setMine(votedIds());
  }, [loadRecs]);

  const vote = useCallback(
    async (id: string) => {
      if (mine.includes(id)) return;
      setMine((m) => [...m, id]);
      markVoted(id);
      setRecs((rs) => rs.map((r) => (r.id === id ? { ...r, votes: r.votes + 1 } : r)));
      try {
        await castVote({ data: { id, voterKey: voterKey() } });
      } catch {
        /* the local tally still reads right for this visitor */
      }
    },
    [castVote, mine],
  );

  const visible = useMemo(() => {
    if (moodIds) return moodIds.map((id) => shelf.find((a) => a.id === id)!).filter(Boolean);
    return shelf.filter(
      (a) =>
        (kind === "all" || a.film === (kind === "films")) &&
        (!state || stateOf(a) === state) &&
        (!genre || a.genres.includes(genre)),
    );
  }, [kind, state, genre, moodIds]);
  const shown = open && shelf.find((a) => a.id === open.id);
  const close = useCallback(() => {
    setOpen(null);
    dispatchEvent(new Event("anime-closed"));
  }, []);

  async function runMood(e: React.FormEvent) {
    e.preventDefault();
    if (mood.trim().length < 2) return;
    setMoodBusy(true);
    setMoodError(null);
    try {
      const res = await askMood({ data: { mood: mood.trim() } });
      if (res.error) {
        setMoodError(res.error);
        setMoodIds(null);
      } else {
        setMoodIds(res.ids);
        setMoodLine(res.line);
      }
    } catch {
      setMoodError("The curator could not answer just now.");
    } finally {
      setMoodBusy(false);
    }
  }

  async function runSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!q.trim()) return;
    setPickHit(null);
    setHits(await search({ data: { q: q.trim() } }).catch(() => []));
  }

  async function submitRec(e: React.FormEvent) {
    e.preventDefault();
    if (!pickHit) return;
    const res = await add({
      data: {
        catalogueId: pickHit.catalogueId,
        title: pickHit.title,
        romaji: pickHit.romaji,
        cover: pickHit.cover,
        year: pickHit.year,
        episodes: pickHit.episodes,
        synopsis: pickHit.synopsis,
        recommender: recName.trim() || "Anonymous",
        note: recNote.trim() || null,
      },
    }).catch(() => ({ ok: false as const, reason: "Could not save that right now." }));
    if (res.ok) {
      setRecMsg("It is on the list now. Thank you!");
      setPickHit(null);
      setHits(null);
      setQ("");
      loadRecs();
    } else setRecMsg(res.reason);
  }

  return (
    <div className="page shop-page">
      <PageNav />
      <main>
        <AnimeShop onPick={(id, name) => setOpen({ id, figure: name ?? "" })} />
        <div className="page-wrap an-wrap" id="collection">
          <h2 className="an-h">The whole collection</h2>

          <form onSubmit={runMood} className="an-mood">
            <label htmlFor="mood">What are you in the mood for?</label>
            <div>
              <input
                id="mood"
                className="field"
                value={mood}
                onChange={(e) => setMood(e.target.value)}
                placeholder="Something that makes me cry, but in a good way"
                maxLength={160}
              />
              <button className="btn-ink primary" type="submit" disabled={moodBusy}>
                {moodBusy ? "Looking…" : "Find me one"}
              </button>
            </div>
            <p aria-live="polite">
              {moodError ?? (moodIds ? moodLine : "An AI helper picks from this list only.")}
            </p>
          </form>

          {moodIds ? (
            <p className="an-count">
              {visible.length} picked for you.{" "}
              <button type="button" className="an-link" onClick={() => setMoodIds(null)}>
                Show all {shelf.length} again
              </button>
            </p>
          ) : (
            <>
              <div className="filters" role="group" aria-label="Filter the list">
                {(["all", "series", "films"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={kind === k}
                    onClick={() => setKind(k)}
                  >
                    {k === "all" ? "All" : k === "series" ? "Series" : "Films"}
                  </button>
                ))}
                {(Object.keys(STATES) as State[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={state === k}
                    onClick={() => setState((s) => (s === k ? null : k))}
                  >
                    {STATES[k]}
                  </button>
                ))}
                <select aria-label="Genre" value={genre} onChange={(e) => setGenre(e.target.value)}>
                  <option value="">Every genre</option>
                  {allGenres.map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
              </div>
              <p className="an-count" aria-live="polite">
                {visible.length === shelf.length
                  ? `All ${shelf.length}.`
                  : visible.length === 0
                    ? "Nothing fits all of that. Try fewer filters."
                    : `${visible.length} of ${shelf.length}.`}
              </p>
            </>
          )}

          <ul className="an-grid" aria-label="Anime">
            {visible.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => setOpen({ id: a.id, figure: null })}>
                  <Poster a={a} />
                  <b>{a.title}</b>
                  <small>
                    {stateOf(a) === "watching" && "Watching, "}
                    {progressOf(a)}
                  </small>
                  <Progress a={a} />
                </button>
              </li>
            ))}
          </ul>

          <div className="grid-2 an-rec">
            <section aria-labelledby="rec-h">
              <h2 id="rec-h" className="an-h">
                Recommend one
              </h2>
              <form onSubmit={runSearch} className="an-search">
                <label htmlFor="rq" className="sr-only">
                  Search for an anime
                </label>
                <input
                  id="rq"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search for an anime"
                  className="field"
                />
                <button className="btn-ink" type="submit">
                  Search
                </button>
              </form>
              {hits && hits.length === 0 && (
                <p>Nothing found. Try the Japanese or the English title.</p>
              )}
              {hits && hits.length > 0 && !pickHit && (
                <ul className="an-hits">
                  {hits.map((h) => (
                    <li key={h.catalogueId}>
                      <button type="button" onClick={() => setPickHit(h)}>
                        {h.title} {h.year ? <small>{h.year}</small> : null}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {pickHit && (
                <form onSubmit={submitRec} className="an-send">
                  <p>
                    You picked <b>{pickHit.title}</b>.{" "}
                    <button type="button" className="an-link" onClick={() => setPickHit(null)}>
                      Change it
                    </button>
                  </p>
                  <div className="form-row">
                    <label htmlFor="rn">Your name (optional)</label>
                    <input
                      id="rn"
                      value={recName}
                      onChange={(e) => setRecName(e.target.value)}
                      maxLength={60}
                    />
                  </div>
                  <div className="form-row">
                    <label htmlFor="rnote">Why he should watch it (optional)</label>
                    <textarea
                      id="rnote"
                      value={recNote}
                      onChange={(e) => setRecNote(e.target.value)}
                      maxLength={400}
                      rows={3}
                    />
                  </div>
                  <button type="submit" className="btn-ink primary">
                    Send it to him
                  </button>
                </form>
              )}
              {recMsg && <p role="status">{recMsg}</p>}
            </section>
            <section aria-labelledby="recs-h">
              <h2 id="recs-h" className="an-h">
                From visitors
              </h2>
              {recs.length === 0 ? (
                <p>No one has recommended anything yet. Yours could be the first.</p>
              ) : (
                <ul className="an-recs">
                  {[...recs]
                    .sort((x, y) => y.votes - x.votes)
                    .map((r) => (
                      <li key={r.id}>
                        {r.cover && (
                          <img
                            src={r.cover
                              .replace("/original.", "/medium.")
                              .replace("/large.", "/medium.")}
                            alt=""
                            loading="lazy"
                            width={48}
                            height={68}
                          />
                        )}
                        <p>
                          <b>{r.title}</b>
                          <small>
                            from {r.recommender}
                            {r.note ? `: “${r.note}”` : ""}
                          </small>
                        </p>
                        <button
                          type="button"
                          className="btn-ink"
                          onClick={() => vote(r.id)}
                          disabled={mine.includes(r.id)}
                          aria-label={`Vote for ${r.title}`}
                        >
                          ▲ {r.votes}
                        </button>
                      </li>
                    ))}
                </ul>
              )}
            </section>
          </div>
          <p className="an-foot">
            Episode totals were checked against AniList on 23 December 2026. The posters, and the
            anime, manga and manhwa covers in the shop, come from Kitsu and belong to their studios,
            authors and publishers. The figures are fan-made, each one named on the{" "}
            <a href="/credits">credits page</a>.
          </p>
        </div>
      </main>
      {shown && open && <Details key={shown.id} a={shown} figure={open.figure} close={close} />}
      <Footer />
    </div>
  );
}
