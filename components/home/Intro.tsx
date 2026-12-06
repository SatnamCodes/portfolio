import { PageLink as Link } from "@/components/PageLink";
import { ExternalLink } from "@/components/ExternalLink";
import { PROFILES } from "@/lib/seo";
import s from "./Intro.module.css";

// A five-second answer to "who is this?" for anyone who lands here, before the prism and the manifesto.
export function Intro() {
  return (
    <section className={s.intro} aria-label="About">
      <p className={s.name}>Satnam Singh</p>
      <p className={s.line}>
        GPU kernel and ML systems engineer. Research intern at MPI-SWS working on GPU memory for LLM
        agents; CUDA SGEMM merged into Harvard&apos;s TinyTorch; contributor to LinkedIn&apos;s
        Liger-Kernel.
      </p>
      <nav className={s.links} aria-label="Quick links">
        <Link href="/projects">Projects</Link>
        <Link href="/projects#resumes">Résumé</Link>
        <ExternalLink href={PROFILES.github}>GitHub</ExternalLink>
        <ExternalLink href={PROFILES.linkedin}>LinkedIn</ExternalLink>
        <Link href="/post">Contact</Link>
      </nav>
    </section>
  );
}
