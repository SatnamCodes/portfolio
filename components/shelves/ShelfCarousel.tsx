"use client";

import { motion, useMotionValue, useSpring } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { BookData } from "./Library";
import s from "./carousel.module.css";

// One shelf as a row of spines with the chosen book pulled out to face the reader, its cover drawn
// from the spine's own colours. Click a spine to bring it forward; click the cover (or Read) to open
// the notes. Arrows, keys and a sideways drag move along the row.

const EASE = [0.22, 1, 0.36, 1] as const;
const FALLBACK = { color: "#efe7d7", ink: "#3e2723", accent: "#5d4037" };

function hash(t: string) {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
  return h >>> 0;
}

function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(1200);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** A small printed emblem for the cover, chosen per book: sun on a horizon, rings, a wave, a star. */
function Motif({ seed, ink, accent }: { seed: number; ink: string; accent: string }) {
  const kind = seed % 5;
  return (
    <svg viewBox="0 0 100 70" className={s.motif} aria-hidden="true">
      {kind === 0 && (
        <>
          <circle cx="50" cy="36" r="20" fill={accent} />
          <line x1="8" y1="50" x2="92" y2="50" stroke={ink} strokeWidth="1.2" />
          {[56, 61, 66].map((y, i) => (
            <line key={y} x1={20 + i * 8} y1={y} x2={80 - i * 8} y2={y} stroke={ink} strokeWidth="0.8" />
          ))}
        </>
      )}
      {kind === 1 &&
        [26, 19, 12, 5].map((r, i) => (
          <circle key={r} cx="50" cy="35" r={r} fill="none" stroke={i === 3 ? accent : ink} strokeWidth={i === 3 ? 5 : 0.9} />
        ))}
      {kind === 2 && (
        <>
          {[0, 1, 2, 3].map((i) => (
            <path
              key={i}
              d={`M6 ${24 + i * 9} C 26 ${14 + i * 9}, 40 ${34 + i * 9}, 50 ${24 + i * 9} S 74 ${14 + i * 9}, 94 ${24 + i * 9}`}
              fill="none"
              stroke={i === 1 ? accent : ink}
              strokeWidth={i === 1 ? 2.2 : 0.9}
            />
          ))}
        </>
      )}
      {kind === 3 && (
        <>
          <path d="M50 8 L55 30 L77 35 L55 40 L50 62 L45 40 L23 35 L45 30 Z" fill={accent} />
          <circle cx="50" cy="35" r="28" fill="none" stroke={ink} strokeWidth="0.8" />
        </>
      )}
      {kind === 4 && (
        <>
          <rect x="22" y="10" width="56" height="50" fill="none" stroke={ink} strokeWidth="0.9" />
          <rect x="34" y="22" width="32" height="26" fill={accent} />
          <line x1="22" y1="60" x2="78" y2="10" stroke={ink} strokeWidth="0.8" />
        </>
      )}
    </svg>
  );
}

export function ShelfCarousel({
  category,
  books,
  openSlug,
  interactive,
  reduced,
  onOpen,
  registerButton,
}: {
  category: string;
  books: BookData[];
  openSlug: string | null;
  interactive: boolean;
  reduced: boolean;
  onOpen: (slug: string) => void;
  registerButton: (slug: string, el: HTMLButtonElement | null) => void;
}) {
  const [frame, width] = useSize();
  const narrow = width < 640;
  const startAt = useMemo(() => {
    const i = books.findIndex((b) => b.slug === openSlug);
    if (i >= 0) return i;
    // Open on the book nearest the middle that has a real cover, so the shelf leads with one.
    const mid = Math.floor((books.length - 1) / 2);
    const withCover = books.map((b, k) => (b.cover ? k : -1)).filter((k) => k >= 0);
    return withCover.length ? withCover.reduce((a, k) => (Math.abs(k - mid) < Math.abs(a - mid) ? k : a)) : mid;
    // Only the first render picks the starting book.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [active, setActive] = useState(startAt);
  const go = (i: number) => setActive(Math.max(0, Math.min(books.length - 1, i)));

  // A book opened from elsewhere (the index, a link) comes forward on its shelf.
  useEffect(() => {
    const i = books.findIndex((b) => b.slug === openSlug);
    if (i >= 0) setActive(i);
  }, [openSlug, books]);

  const coverW = narrow ? 148 : 206;
  const coverH = narrow ? 212 : 292;
  const gap = narrow ? 6 : 9;
  const spineW = (b: BookData) => {
    const t = b.spine?.thickness ?? b.variation.thickness;
    return Math.round((narrow ? 0.5 : 0.62) * Math.min(70, Math.max(22, t))) + (narrow ? 14 : 18);
  };
  const spineH = (b: BookData) => {
    const h = b.spine?.height ?? b.variation.height;
    return Math.round(coverH * (0.8 + ((h - 100) / 140) * 0.17));
  };
  // Every book is a box: spine T wide, cover C deep, the same height on both faces. C follows the
  // real cover's proportions once its image has loaded, so the photo is never cropped.
  const [aspects, setAspects] = useState<Record<string, number>>({});
  const faceW = (b: BookData) => Math.round(spineH(b) * Math.min(0.86, Math.max(0.6, aspects[b.slug] ?? 0.7)));
  // A book is a spine and a cover joined at one edge (the hinge). On the shelf the spine faces us and
  // the cover runs straight back; pulled out, the spine swings back to a sliver and the cover swings
  // round to face us, nearly square.
  const SPINE_BACK = 76, COVER_TILT = 10;
  const rad = (d: number) => (d * Math.PI) / 180;
  const sliver = (b: BookData) => spineW(b) * Math.cos(rad(SPINE_BACK));
  const footprint = (b: BookData, turned: boolean) =>
    turned
      ? { w: Math.round(sliver(b) + faceW(b) * Math.cos(rad(COVER_TILT))) + 2, c: 0 }
      : { w: spineW(b), c: 0 };
  const widths = books.map((b, i) => footprint(b, i === active).w);
  const before = widths.slice(0, active).reduce((a, w) => a + w + gap, 0);
  const x = width / 2 - (before + widths[active] / 2);
  void coverW;
  // Springs for the whole shelf: books overshoot a touch and settle, like real weight.
  const spring = reduced ? { duration: 0 } : { type: "spring" as const, stiffness: 120, damping: 17, mass: 1 };
  // The pulled-out book follows the cursor a little, on a soft spring.
  const tiltX = useSpring(useMotionValue(0), { stiffness: 150, damping: 14 });
  const tiltY = useSpring(useMotionValue(0), { stiffness: 150, damping: 14 });
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sideways drag on the row.
  const drag = useRef<{ x: number; at: number } | null>(null);
  const moved = useRef(false);

  const book = books[active];
  if (!book) return null;

  return (
    <section className={s.shelf} aria-labelledby={`shelf-${category}`}>
      <header className={s.head}>
        <h2 id={`shelf-${category}`} className={s.category}>
          {category}
        </h2>
        <span className={s.count}>
          {String(active + 1).padStart(2, "0")} / {String(books.length).padStart(2, "0")}
        </span>
      </header>

      <div
        ref={frame}
        className={s.frame}
        style={{ height: coverH + 26 }}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") { e.preventDefault(); go(active + 1); }
          if (e.key === "ArrowLeft") { e.preventDefault(); go(active - 1); }
        }}
        onPointerDown={(e) => { drag.current = { x: e.clientX, at: active }; moved.current = false; }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const dx = e.clientX - drag.current.x;
          if (Math.abs(dx) > 8) moved.current = true;
          go(drag.current.at - Math.round(dx / (narrow ? 40 : 55)));
        }}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
        onPointerLeave={() => { drag.current = null; }}
      >
        <motion.ol
          className={s.track}
          style={{ gap }}
          initial={false}
          animate={{ x }}
          transition={spring}
        >
          {books.map((b, i) => {
            const sp = { ...FALLBACK, ...b.spine };
            const isActive = i === active;
            const isOpen = b.slug === openSlug;
            const seed = hash(b.slug);
            const label = sp.label ?? b.title;
            const style = {
              "--c": sp.color,
              "--ink": sp.ink,
              "--accent": sp.accent ?? sp.ink,
            } as React.CSSProperties;
            return (
              <motion.li
                key={b.slug}
                className={s.slot}
                initial={false}
                animate={{
                  width: widths[i],
                  // Neighbours of a pulled-out book lean away into the gap it left.
                  rotate: reduced ? 0 : i === active - 1 ? -2.2 : i === active + 1 ? 2.2 : 0,
                }}
                transition={spring}
                style={{ height: spineH(b), transformOrigin: i < active ? "0% 100%" : "100% 100%" }}
                data-active={isActive || undefined}
              >
                <span className={s.contact} aria-hidden="true" />
                <button
                  ref={isActive ? (el) => registerButton(b.slug, el) : undefined}
                  type="button"
                  className={s.bookBtn}
                  disabled={!interactive}
                  tabIndex={isActive || Math.abs(i - active) === 1 ? 0 : -1}
                  aria-label={isActive ? `Open notes: ${b.title}${b.author ? `, ${b.author}` : ""}` : `Bring forward: ${b.title}`}
                  onClick={() => {
                    if (moved.current) return;
                    if (isActive) onOpen(b.slug);
                    else go(i);
                  }}
                  onPointerEnter={(e) => {
                    if (e.pointerType !== "mouse" || isActive || drag.current) return;
                    hoverTimer.current = setTimeout(() => go(i), 220);
                  }}
                  onPointerLeave={() => {
                    if (hoverTimer.current) clearTimeout(hoverTimer.current);
                    if (isActive) { tiltX.set(0); tiltY.set(0); }
                  }}
                  onPointerMove={(e) => {
                    if (!isActive || reduced || e.pointerType !== "mouse") return;
                    const r = e.currentTarget.getBoundingClientRect();
                    tiltY.set(((e.clientX - r.left) / r.width - 0.5) * 14);
                    tiltX.set(-((e.clientY - r.top) / r.height - 0.5) * 10);
                  }}
                >
                  {isActive && <motion.span className={s.cast} aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: isOpen ? 0 : 1 }} transition={{ duration: 0.6, delay: 0.15 }} />}
                  {/* Where the notes open from: a flat stand-in the size of the turned cover. */}
                  {isActive && !reduced && !isOpen && (
                    <motion.span layoutId={`book-${b.slug}`} className={s.anchor} />
                  )}
                  <motion.span
                    className={s.tilt}
                    style={isActive ? { rotateX: tiltX, rotateY: tiltY } : undefined}
                  >
                  {/* The hinge: where spine and cover meet. */}
                  <motion.span
                    className={s.hinge}
                    initial={false}
                    animate={{ left: isActive ? sliver(b) : spineW(b), y: isActive ? -6 : 0, opacity: isOpen ? 0 : 1 }}
                    transition={spring}
                    style={style}
                  >
                    <motion.span
                      className={`${s.face} ${s.spine}`}
                      data-serif={sp.type !== "sans" || undefined}
                      initial={false}
                      animate={{ rotateY: isActive ? -SPINE_BACK : 0 }}
                      transition={spring}
                      style={{ width: spineW(b), right: 0, transformOrigin: "100% 50%" }}
                    >
                      <span className={s.band} aria-hidden="true" />
                      <span className={s.spineTitle}>{label}</span>
                      <span className={s.spineFoot}>{sp.byline ?? ""}</span>
                      <span className={s.band} data-foot="" aria-hidden="true" />
                      <motion.span className={s.shade} aria-hidden="true" initial={false} animate={{ opacity: isActive ? 0.5 : 0 }} transition={spring} />
                    </motion.span>
                    <motion.span
                      className={`${s.face} ${s.cover}`}
                      data-serif={sp.type !== "sans" || undefined}
                      initial={false}
                      animate={{ rotateY: isActive ? COVER_TILT : 90 }}
                      transition={spring}
                      style={{ width: faceW(b), left: 0, transformOrigin: "0% 50%" }}
                    >
                      <span className={s.coverEdge} aria-hidden="true" />
                      <span className={s.coverTop}>{b.author ?? b.kindLabel}</span>
                      <span className={s.coverTitle} data-long={b.title.length > 22 || undefined} data-xlong={b.title.length > 36 || undefined}>{b.title}</span>
                      <Motif seed={seed} ink={sp.ink} accent={sp.accent ?? sp.ink} />
                      <span className={s.coverFoot}>
                        <span>{sp.byline ?? ""}</span>
                        <span className={s.mark}>{category.split(" ")[0]}</span>
                      </span>
                      {b.cover ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          className={s.photo}
                          src={b.cover}
                          alt=""
                          loading={Math.abs(i - active) < 4 ? "eager" : "lazy"}
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onLoad={(e) => {
                            const im = e.currentTarget;
                            if (im.naturalWidth > 1 && im.naturalHeight > 1) {
                              const r = im.naturalWidth / im.naturalHeight;
                              setAspects((a) => (a[b.slug] ? a : { ...a, [b.slug]: r }));
                            }
                          }}
                          onError={(e) => { e.currentTarget.style.display = "none"; }}
                        />
                      ) : null}
                    </motion.span>
                  </motion.span>
                  </motion.span>
                </button>
              </motion.li>
            );
          })}
        </motion.ol>
      </div>

      <div className={s.caption}>
        <button type="button" className={s.arrow} onClick={() => go(active - 1)} disabled={active === 0} aria-label={`Previous book on ${category}`}>
          ←
        </button>
        <motion.div
          key={book.slug}
          className={s.meta}
          initial={reduced ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE, delay: reduced ? 0 : 0.15 }}
          aria-live="polite"
        >
          <p className={s.title}>{book.title}</p>
          {book.author && <p className={s.author}>{book.author}</p>}
          <button type="button" className={s.read} onClick={() => onOpen(book.slug)} disabled={!interactive}>
            <span className={s.play} aria-hidden="true">▸</span> {book.kindLabel}
          </button>
        </motion.div>
        <button type="button" className={s.arrow} onClick={() => go(active + 1)} disabled={active === books.length - 1} aria-label={`Next book on ${category}`}>
          →
        </button>
      </div>
    </section>
  );
}
