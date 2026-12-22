import { ArrowUpRight, Camera, Check, Database, MessageCircle, Radio, Workflow } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import type { ReactNode } from "react"
import { featuredProjects, type FeaturedProject } from "@/content/projects"
import { InteractiveSurface } from "./InteractiveSurface"
import { Section } from "./Section"
import { Tag } from "./Tag"

function MetaVisual() {
  return <div className="meta-visual" aria-hidden="true">
    <div className="meta-visual-grid" />
    <svg className="meta-connections" viewBox="0 0 640 350" fill="none"><path d="M145 110 C260 110 220 175 320 175 S395 90 490 90 M145 250 C250 250 220 175 320 175 S390 260 490 260" /><path className="flow-signal" d="M145 110 C260 110 220 175 320 175 S395 90 490 90 M145 250 C250 250 220 175 320 175 S390 260 490 260" /></svg>
    <div className="meta-node node-whatsapp"><MessageCircle /><span>WhatsApp</span></div>
    <div className="meta-node node-instagram"><Camera /><span>Instagram</span></div>
    <div className="meta-hub"><Workflow size={36} /><span>produto SaaS</span></div>
    <div className="meta-node node-ads"><Radio /><span>Marketing API</span></div>
    <div className="meta-node node-database"><Database /><span>Supabase</span></div>
    <span className="meta-approved"><Check size={12} /> App Review aprovado</span>
  </div>
}

function DashboardVisual() {
  return <div className="bi-visual" aria-hidden="true">
    <div className="bi-visual-kpis"><span><i>Investimento</i><b /></span><span><i>Leads</i><b /></span><span><i>Custo por lead</i><b /></span></div>
    <svg viewBox="0 0 520 190" fill="none" preserveAspectRatio="none">
      {[62, 84, 70, 104, 96, 128, 112, 146, 134, 160].map((height, index) => <rect key={index} className="bi-bar" x={12 + index * 51} y={182 - height} width="26" height={height} rx="4" />)}
      <path className="bi-line" d="M25 140 C55 128 62 132 76 122 S110 126 127 112 S160 96 178 92 S212 96 229 78 S262 74 280 60 S314 66 331 48 S365 44 382 34 S416 38 433 24 S468 20 484 12" />
    </svg>
  </div>
}

function FunnelVisual() {
  return <div className="funnel-visual" aria-hidden="true">
    {["Leads", "Demos agendadas", "Demos realizadas", "Vendas"].map((step, index) => <div key={step} style={{ width: `${100 - index * 19}%` }}><span>{step}</span></div>)}
  </div>
}

function ProjectVisual({ project }: { project: FeaturedProject }) {
  if (project.slug === "painel-leads-campanhas") return <FunnelVisual />
  const image = project.images[0]
  if (!image) return <MetaVisual />
  return <div className="project-browser"><div className="browser-chrome"><i /><i /><i /><span>{project.company} / {project.title}</span></div><div className="project-screenshot"><Image src={image.src} alt={image.alt} fill sizes="(min-width: 900px) 550px, 90vw" className="object-cover object-top" /></div></div>
}

type CardProps = { index: number; href: string; visual: ReactNode; meta: [string, string]; title: string; summary: string; tags: string[]; cta: string }

function FeaturedCard({ index, href, visual, meta, title, summary, tags, cta }: CardProps) {
  return (
    <InteractiveSurface className={`featured-card featured-card-${index}`}>
      <Link href={href} className="featured-link">
        <div className={`project-preview preview-${index}`}>
          {visual}
          <span className="preview-open"><ArrowUpRight size={22} /></span>
        </div>
        <div className="featured-copy">
          <div className="project-meta"><span>{meta[0]}</span><span>{meta[1]}</span></div>
          <h3>{title}</h3><p>{summary}</p>
          <div className="featured-bottom"><div className="flex flex-wrap gap-2">{tags.slice(0, 3).map(tag => <Tag key={tag}>{tag}</Tag>)}</div><span className="case-link">{cta} <ArrowUpRight size={16} /></span></div>
        </div>
      </Link>
    </InteractiveSurface>
  )
}

export function Featured() {
  return (
    <Section id="destaques" eyebrow="Trabalhos selecionados" title="Dados que viraram decisão." description="Dashboards, funil, segmentação e integrações. O problema de negócio por trás de cada um e o que foi construído para resolver.">
      <div className="featured-grid">
        <FeaturedCard
          index={0}
          href="/demo/bi-marketing"
          visual={<DashboardVisual />}
          meta={["Demo interativa", "Dados fictícios"]}
          title="Painel de BI de marketing"
          summary="Investimento, campanhas de tráfego e eventos em uma só visão. Filtre por período, regional e canal e veja os insights mudarem com o recorte."
          tags={["Dashboard", "Funil", "Campanhas e eventos"]}
          cta="Abrir o painel"
        />
        {featuredProjects.map((project, index) => (
          <FeaturedCard
            key={project.slug}
            index={index + 1}
            href={`/projetos/${project.slug}`}
            visual={<ProjectVisual project={project} />}
            meta={[project.company, project.period]}
            title={project.title}
            summary={project.summary}
            tags={project.tags}
            cta="Ver projeto"
          />
        ))}
      </div>
    </Section>
  )
}
