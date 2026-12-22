export type SkillGroup = {
  title: string
  skills: string[]
}

export const skillGroups: SkillGroup[] = [
  {
    title: "Dados e BI",
    skills: ["SQL", "Power BI", "Dashboards web", "KPIs e funil", "Modelagem e Data Warehouse", "PostgreSQL", "MySQL", "Excel"],
  },
  {
    title: "ETL e análise",
    skills: ["Python", "Pandas", "Streamlit", "n8n", "ETL/ELT", "Web scraping", "Elasticsearch"],
  },
  {
    title: "Marketing e CRM",
    skills: ["Marketing API (Meta Ads)", "Campanhas e UTMs", "Kommo CRM", "Disparos por WhatsApp", "WhatsApp Cloud API", "Instagram API", "Pipefy", "Jira"],
  },
  {
    title: "IA e agentes",
    skills: ["Agentes de atendimento", "LLMs", "Claude Code", "Codex", "MCP", "Embeddings e NLP", "Whisper", "Lovable", "v0.dev"],
  },
  {
    title: "APIs e integrações",
    skills: ["FastAPI", "APIs REST", "Webhooks", "Meta Graph API", "Redis"],
  },
  {
    title: "Produto e entrega",
    skills: ["TypeScript", "React", "Next.js", "Supabase", "Vercel", "Git", "GitHub Actions", "CI/CD"],
  },
]
