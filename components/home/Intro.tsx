import { PageLink as Link } from "@/components/PageLink";
import { ExternalLink } from "@/components/ExternalLink";
import { PROFILES } from "@/lib/seo";
import s from "./Intro.module.css";

// A five-second answer to "who is this?" for anyone who lands here, before the prism and the manifesto.
export function Intro() {
  return (
    <section className={s.intro} aria-label="About">
      <p className={s.line}>
        Satnam Singh · GPU kernel &amp; ML systems engineer · Research intern at MPI-SWS · CUDA SGEMM
        merged into Harvard&apos;s TinyTorch · Liger-Kernel contributor
      </p>
      <nav className={s.links} aria-label="Quick links">
        <Link href="/projects">Projects</Link>
        <a href="/resumes/Satnam_Singh_CUDA_HPC_Infra.pdf">Résumé</a>
        <ExternalLink href={PROFILES.github}>GitHub</ExternalLink>
        <ExternalLink href={PROFILES.linkedin}>LinkedIn</ExternalLink>
        <Link href="/post">Contact</Link>
      </nav>
    </section>
  );
}
