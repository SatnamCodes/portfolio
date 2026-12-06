import { ExternalLink } from "@/components/ExternalLink";
import s from "./OpenSource.module.css";

// Work merged into, or done with, other people's codebases. Shown above the project log because
// it is the strongest signal on the page.
const ITEMS: { title: string; where: string; href: string; note: string }[] = [
  {
    title: "CUDA SGEMM extension, merged",
    where: "Harvard TinyTorch (MLSysBook)",
    href: "https://github.com/harvard-edge/cs249r_book",
    note: "A CUDA single-precision matrix multiply added to Harvard's teaching framework for ML systems.",
  },
  {
    title: "Triton kernel issues #1705 and #1706",
    where: "LinkedIn Liger-Kernel",
    href: "https://github.com/linkedin/Liger-Kernel/issues/1705",
    note: "Contributions to LinkedIn's open-source Triton kernels for LLM training.",
  },
  {
    title: "GPU memory reload costs for LLM agents",
    where: "Research intern, MPI-SWS Data Systems Group",
    href: "https://github.com/SatnamCodes/clawvm",
    note: "Benchmarking what it costs to evict and reload an LLM agent's context on the GPU (ClawVM).",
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
