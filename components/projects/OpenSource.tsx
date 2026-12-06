import { ExternalLink } from "@/components/ExternalLink";
import s from "./OpenSource.module.css";

// Work merged into, or done with, other people's codebases. Shown above the project log because
// it is the strongest signal on the page.
const ITEMS: { title: string; where: string; href: string; note: string }[] = [
  {
    title: "CUDA SGEMM extension, PRs #2146 and #2173 merged",
    where: "Harvard TinyTorch (MLSysBook)",
    href: "https://github.com/harvard-edge/cs249r_book/pull/2146",
    note: "Three teaching kernels (naive, coalesced, tiled) called from Python with no PyTorch dependency: 116 to 850 GFLOP/s (7.3x) on an RTX 4060, plus a textbook chapter walking through them with Nsight Compute counters.",
  },
  {
    title: "Gradient-corruption fix, PR #1748",
    where: "LinkedIn Liger-Kernel",
    href: "https://github.com/linkedin/Liger-Kernel/pull/1748",
    note: "SwiGLU and GeGLU backward kernels overwrote their saved inputs, corrupting gradients in multi-consumer graphs (issue #1706). Fix with an in_place opt-in and regression tests; under review.",
  },
  {
    title: "GPU memory reload costs for LLM agents",
    where: "Research intern, MPI-SWS Data Systems Group",
    href: "https://github.com/SatnamCodes/clawvm",
    note: "Measuring whether LLM-agent context eviction (ClawVM) matches real GPU reload costs. Found that the first host-GPU copy after 20 s idle, with PCIe dropped to Gen 1, costs an extra 5 to 7.5 ms (about 390x a warm 64 KiB copy), which CUDA events miss.",
  },
];

export function OpenSource() {
  return (
    <section className={s.wrap} aria-labelledby="oss-title">
      <h2 id="oss-title" className={s.heading}>
        Open source &amp; research
      </h2>
      <ul className={s.list}>
        {ITEMS.map((it) => (
          <li key={it.title} className={s.item}>
            <span className={s.where}>{it.where}</span>
            <span className={s.title}>
              <ExternalLink href={it.href}>{it.title}</ExternalLink>
            </span>
            <span className={s.note}>{it.note}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
