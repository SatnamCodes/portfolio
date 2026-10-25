"use client";

// The first screen's visual, seen through one of two lenses: the prism (light, split) or the
// Chladni plate (sound, made visible). Both fill the same frame; the arrows turn between them.
// The plate's code and data load only when it is turned to.
import dynamic from "next/dynamic";
import { useState } from "react";
import { PrismStage } from "./PrismStage";
import s from "./HeroLens.module.css";

const ChladniStage = dynamic(() => import("./ChladniStage"), {
  ssr: false,
  // Holds the frame's place (and its dark ground) while the plate's code arrives.
  loading: () => <div className={s.placeholder} aria-hidden="true" />,
});

const LENSES = ["prism", "plate"] as const;
const NAMES = { prism: "the prism", plate: "the Chladni plate" } as const;

export function HeroLens({
  interests,
  prismDescription,
  plateDescription,
}: {
  interests: readonly string[];
  prismDescription: string;
  plateDescription: string;
}) {
  const [index, setIndex] = useState(0);
  const [turned, setTurned] = useState(false);
  const lens = LENSES[index];
  const turn = (d: number) => {
    setTurned(true);
    setIndex((i) => (i + d + LENSES.length) % LENSES.length);
  };

  return (
    <div className={s.lens}>
      <div key={lens} className={s.view} data-lens={lens} data-turned={turned || undefined}>
        {lens === "prism" ? (
          <PrismStage interests={interests} description={prismDescription} />
        ) : (
          <ChladniStage description={plateDescription} />
        )}
      </div>
      <div className={s.switcher}>
        <button
          type="button"
          className={s.arrow}
          onClick={() => turn(-1)}
          aria-label={`Previous: ${NAMES[LENSES[(index + LENSES.length - 1) % LENSES.length]]}`}
        >
          ←
        </button>
        <p className={s.name} aria-live="polite">
          {NAMES[lens]}
          <span className={s.count}>
            {" "}
            · {index + 1} / {LENSES.length}
          </span>
        </p>
        <button
          type="button"
          className={s.arrow}
          onClick={() => turn(1)}
          aria-label={`Next: ${NAMES[LENSES[(index + 1) % LENSES.length]]}`}
        >
          →
        </button>
      </div>
    </div>
  );
}
