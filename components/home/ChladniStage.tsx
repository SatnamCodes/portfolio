"use client";

// The Chladni plate: a free brass plate driven at its centre, played from the keyboard. Loaded only
// when the visitor turns the hero lens to it (see HeroLens); the mode data, the sand simulation and
// the audio load after that, on demand.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { PlateEngine, Readout } from "@/lib/chladni/engine";
import type { PlateVoice } from "@/lib/chladni/audio";
import { hzToMidi, midiToHz, noteName, type Mode } from "@/lib/chladni/modes";
import { MarginNotes } from "./MarginNotes";
import s from "./ChladniStage.module.css";

// QWERTY as one chromatic octave from C (physical key positions, so other layouts play the same
// shape). Z and X move the octave.
const KEYS: Record<string, number> = {
  KeyA: 0,
  KeyW: 1,
  KeyS: 2,
  KeyE: 3,
  KeyD: 4,
  KeyF: 5,
  KeyT: 6,
  KeyG: 7,
  KeyY: 8,
  KeyH: 9,
  KeyU: 10,
  KeyJ: 11,
  KeyK: 12,
};
// A centre drive only reaches the plate's fully symmetric modes. Its first fifteen resonances run
// from 71 Hz (C♯2) to 2.73 kHz (F7), so Z and X span octaves 2–7. The keyboard starts on C5–C6,
// which holds three of them (811, 874 and 1003 Hz; see public/chladni/modes.json).
const DEFAULT_OCTAVE = 5;
const OCTAVES = [2, 7] as const;
// The tappable row on touch screens: the white keys of the current octave.
const TOUCH_KEYS = [0, 2, 4, 5, 7, 9, 11, 12];

function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const m = matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => matchMedia(query).matches,
    () => false,
  );
}

// Typing in a field (or using a control) never plays the plate.
function isTyping(t: EventTarget | null) {
  if (!(t instanceof HTMLElement)) return false;
  return (
    t.isContentEditable ||
    t.tagName === "INPUT" ||
    t.tagName === "TEXTAREA" ||
    t.tagName === "SELECT" ||
    t.closest("[contenteditable], [role='textbox'], dialog[open]") !== null
  );
}

const fmtHz = (hz: number) => `${hz < 100 ? hz.toFixed(2) : hz.toFixed(1)} Hz`;

export default function ChladniStage({ description }: { description: string }) {
  const frame = useRef<HTMLDivElement>(null);
  const plateRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engine = useRef<PlateEngine | null>(null);
  const audio = useRef<PlateVoice | null>(null);
  const audioLoading = useRef<Promise<PlateVoice | null> | null>(null);
  const interacted = useRef(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [readout, setReadout] = useState<Readout | null>(null);
  const [octave, setOctave] = useState(DEFAULT_OCTAVE);
  const [tuned, setTuned] = useState(false);
  const [inView, setInView] = useState(false);
  const [sliderHz, setSliderHz] = useState(220);
  const [range, setRange] = useState<[number, number]>([30, 600]);
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const touch = useMedia("(hover: none), (pointer: coarse)");
  const octaveRef = useRef(octave);
  const tunedRef = useRef(tuned);
  useEffect(() => {
    octaveRef.current = octave;
    tunedRef.current = tuned;
  }, [octave, tuned]);

  // The frequency a key drives: equal temperament, or the nearest driven plate mode when tuned.
  const frequency = useCallback((midi: number) => {
    const hz = midiToHz(midi);
    const driven = engine.current?.driven;
    if (!tunedRef.current || !driven?.length) return hz;
    let best: Mode = driven[0];
    for (const m of driven)
      if (Math.abs(Math.log(m.hz / hz)) < Math.abs(Math.log(best.hz / hz))) best = m;
    return best.hz;
  }, []);

  // Audio starts on the first gesture only (autoplay rules); the visual never waits for it.
  const ensureAudio = useCallback(() => {
    if (audio.current) return audio.current.resume();
    const eng = engine.current;
    if (!eng || audioLoading.current) return audioLoading.current;
    audioLoading.current = import("@/lib/chladni/audio")
      .then(({ PlateVoice }) => {
        audio.current = new PlateVoice(eng.field.modes);
        return audio.current.resume().then(() => audio.current);
      })
      .catch(() => null);
    return audioLoading.current;
  }, []);

  const firstTouch = useCallback(() => {
    if (interacted.current) return;
    interacted.current = true;
    engine.current?.setActive(true);
  }, []);

  // `name` is the note asked for: a key tuned to a plate mode keeps its own name.
  const play = useCallback(
    (id: string, hz: number, name?: string) => {
      firstTouch();
      engine.current?.noteOn(id, hz, name ?? noteName(hzToMidi(hz)));
      const a = audio.current;
      if (a) a.start(id, hz);
      else void ensureAudio()?.then((v) => v?.start(id, hz));
    },
    [ensureAudio, firstTouch],
  );

  const release = useCallback((id: string) => {
    engine.current?.noteOff(id);
    audio.current?.stop(id);
  }, []);

  const releaseAll = useCallback(() => {
    engine.current?.releaseAll();
    audio.current?.stopAll();
  }, []);

  // Load the modes and start the plate.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let eng: PlateEngine | null = null;
    (async () => {
      try {
        const [{ loadModes }, { PlateEngine }] = await Promise.all([
          import("@/lib/chladni/modes"),
          import("@/lib/chladni/engine"),
        ]);
        const set = await loadModes();
        if (cancelled) return;
        eng = new PlateEngine(canvas, set);
        engine.current = eng;
        eng.onReadout = setReadout;
        const top = set.modes.at(-1)!.hz;
        setRange([30, Math.ceil(top * 1.05)]);
        const box = plateRef.current?.getBoundingClientRect();
        if (box) eng.resize(box.width, box.height, Math.min(2, devicePixelRatio || 1));
        setStatus("ready");
      } catch {
        if (!cancelled) setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
      eng?.destroy();
      engine.current = null;
      audio.current?.close();
      audio.current = null;
      audioLoading.current = null;
    };
  }, []);

  // First picture: a still, settled pattern under reduced motion; otherwise the sand starts
  // scattered and a silent demonstration plays until someone touches the plate.
  useEffect(() => {
    const eng = engine.current;
    if (status !== "ready" || !eng) return;
    if (reduced && !interacted.current) {
      eng.still(eng.driven[Math.min(3, eng.driven.length - 1)]);
    } else if (!interacted.current) {
      eng.startDemo();
    }
  }, [status, reduced]);

  // Run only on screen and in a visible tab; let go of every key when either stops being true.
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), {
      threshold: 0.25,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const eng = engine.current;
    if (status !== "ready" || !eng) return;
    const sync = () => {
      const on = inView && !document.hidden && (!reduced || interacted.current);
      if (!on) releaseAll();
      eng.setActive(on);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("blur", releaseAll);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("blur", releaseAll);
    };
  }, [status, inView, reduced, releaseAll]);

  // Size the canvas to the plate.
  useEffect(() => {
    const el = plateRef.current;
    if (!el || status !== "ready") return;
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      engine.current?.resize(width, height, Math.min(2, devicePixelRatio || 1));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [status]);

  // The keyboard instrument: listening only while the plate is on screen.
  useEffect(() => {
    if (status !== "ready" || !inView) return;
    const held = new Set<string>();
    const down = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      if (e.code in KEYS) {
        e.preventDefault();
        if (e.repeat || held.has(e.code)) return;
        held.add(e.code);
        const midi = 12 * (octaveRef.current + 1) + KEYS[e.code];
        play(`key:${e.code}`, frequency(midi), noteName(midi));
      } else if (e.code === "KeyZ" || e.code === "KeyX") {
        e.preventDefault();
        const d = e.code === "KeyZ" ? -1 : 1;
        setOctave((o) => Math.min(OCTAVES[1], Math.max(OCTAVES[0], o + d)));
      } else if (e.code === "Space") {
        // Space on a focused button or link is that control's own key.
        const t = e.target;
        if (t instanceof HTMLElement && t.closest("button, a[href], summary, [role='button']"))
          return;
        e.preventDefault();
        if (!e.repeat) {
          firstTouch();
          engine.current?.scatter();
        }
      }
    };
    const up = (e: KeyboardEvent) => {
      if (!held.delete(e.code)) return;
      release(`key:${e.code}`);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      for (const code of held) release(`key:${code}`);
    };
  }, [status, inView, play, release, frequency, firstTouch]);

  // The slider: drives while held; from the keyboard, each change sounds briefly.
  const sliderHeld = useRef(false);
  const sliderTimer = useRef(0);
  const toSlider = (hz: number) => Math.log(hz / range[0]) / Math.log(range[1] / range[0]);
  const fromSlider = (v: number) => range[0] * (range[1] / range[0]) ** v;
  const onSlider = (v: number) => {
    let hz = fromSlider(v);
    if (tunedRef.current) hz = frequency(hzToMidi(hz));
    setSliderHz(hz);
    window.clearTimeout(sliderTimer.current);
    if (sliderHeld.current) {
      engine.current?.retune("slider", hz, noteName(hzToMidi(hz)));
      audio.current?.retune("slider", hz);
    } else {
      play("slider", hz);
      sliderTimer.current = window.setTimeout(() => release("slider"), 1400);
    }
  };

  const voice = readout?.voice;
  const mode = readout?.mode;
  const line = voice
    ? [
        voice.label ?? noteName(hzToMidi(voice.hz)),
        fmtHz(voice.hz),
        mode ? `mode (${mode.m}, ${mode.n})` : "—",
      ].join(" · ")
    : status === "error"
      ? "the plate could not be loaded"
      : " ";

  return (
    <figure className={s.figure}>
      <div ref={frame} className={s.frame} data-status={status}>
        <div ref={plateRef} className={s.plate}>
          <canvas ref={canvasRef} className={s.canvas} aria-hidden="true" />
        </div>
        <p className={s.readout} aria-live="polite" aria-atomic="true">
          {line}
        </p>
      </div>
      <MarginNotes near="plate" className={s.note} />

      <div className={s.controls}>
        {!touch && (
          <p className={s.hint}>
            <kbd>A</kbd>–<kbd>K</kbd> play the plate · <kbd>Z</kbd> <kbd>X</kbd> octave{" "}
            <span className={s.octave}>(C{octave})</span> · <kbd>space</kbd> scatters the sand
          </p>
        )}
        {touch && (
          <div className={s.touch}>
            <input
              type="range"
              className={s.slider}
              min={0}
              max={1}
              step={0.001}
              value={toSlider(sliderHz)}
              aria-label="Drive frequency"
              aria-valuetext={fmtHz(sliderHz)}
              onPointerDown={(e) => {
                sliderHeld.current = true;
                const hz = fromSlider(Number((e.target as HTMLInputElement).value));
                play("slider", hz);
              }}
              onPointerUp={() => {
                sliderHeld.current = false;
                release("slider");
              }}
              onPointerCancel={() => {
                sliderHeld.current = false;
                release("slider");
              }}
              onChange={(e) => onSlider(Number(e.target.value))}
            />
            <div className={s.keys} role="group" aria-label={`Notes, octave ${octave}`}>
              {TOUCH_KEYS.map((k) => {
                const midi = 12 * (octave + 1) + k;
                const id = `tap:${k}`;
                return (
                  <button
                    key={k}
                    type="button"
                    className={s.key}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      play(id, frequency(midi), noteName(midi));
                    }}
                    onPointerUp={() => release(id)}
                    onPointerCancel={() => release(id)}
                    onKeyDown={(e) => {
                      if ((e.key === "Enter" || e.key === " ") && !e.repeat)
                        play(id, frequency(midi), noteName(midi));
                    }}
                    onKeyUp={(e) => {
                      if (e.key === "Enter" || e.key === " ") release(id);
                    }}
                  >
                    {noteName(midi).replace(/\d+$/, "")}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <div className={s.toggles}>
          {touch && (
            <button
              type="button"
              className={s.toggle}
              onClick={() => setOctave((o) => (o >= OCTAVES[1] ? OCTAVES[0] : o + 1))}
            >
              octave {octave}
            </button>
          )}
          <button
            type="button"
            className={s.toggle}
            aria-pressed={tuned}
            onClick={() => setTuned((t) => !t)}
          >
            tune to resonance
          </button>
          {touch && (
            <button
              type="button"
              className={s.toggle}
              onClick={() => {
                firstTouch();
                engine.current?.scatter();
              }}
            >
              scatter
            </button>
          )}
        </div>
      </div>
      <figcaption className="visually-hidden">{description}</figcaption>
    </figure>
  );
}
