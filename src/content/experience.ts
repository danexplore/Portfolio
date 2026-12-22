export type Experience = {
  company: string
  role: string
  period: string
  current?: boolean
  bullets: string[]
  stack: string[]
}

export const experiences: Experience[] = [
  {
    company: "TRUST",
    role: "Desenvolvedor e Analista de Dados",
    period: "nov 2026 · atual",
    current: true,
    bullets: [
      "Desenvolvi o CRM de um cliente do terceiro setor a partir de uma base existente: migração de tecnologia, novos canais de atendimento, integrações, permissões e segurança.",
      "Criei e coloquei em produção um agente de IA que faz o primeiro atendimento no WhatsApp, consulta sistemas, resolve o que pode e passa para a equipe o que precisa de uma pessoa.",
      "Cuido da operação do agente: configuração, roteiro, testes simulados, análise de conversas, controle de custo e correções contínuas.",
      "Configuro e realizo disparos e campanhas por WhatsApp, com listas, modelos de mensagem, descadastro e acompanhamento de funil e custo.",
      "Construo indicadores e relatórios gerenciais em SQL: atendimento, NPS, qualidade das conversas e gastos com IA, com comparação entre períodos.",
    ],
    stack: ["SQL", "PostgreSQL", "TypeScript", "React", "Node.js", "LLMs", "WhatsApp Cloud API"],
  },
  {
    company: "Octalab",
    role: "Desenvolvedor com IA",
    period: "mar 2026 · nov 2026",
    bullets: [
      "Liderei a integração com a plataforma Meta (Marketing API, WhatsApp Cloud API e Instagram), levando métricas de campanhas, conjuntos e anúncios para dentro do produto.",
      "Conduzi o App Review da Meta até a aprovação dos apps em produção, incluindo webhooks e permissões.",
      "Implementei funcionalidades de ponta a ponta em produtos SaaS: modelagem no Postgres com RLS, APIs e interfaces em React.",
      "Usei agentes de IA no desenvolvimento, com revisão de código, testes e CI/CD antes de cada entrega.",
    ],
    stack: ["Marketing API", "Meta Graph API", "Supabase", "TypeScript", "Next.js", "GitHub Actions", "Claude Code", "MCP"],
  },
  {
    company: "ecosys AUTO",
    role: "Analista de Dados",
    period: "jul 2025 · mar 2026",
    bullets: [
      "Planejei e estruturei o Data Warehouse da empresa, centralizando dados de ERP, CRM, financeiro e operações para consumo analítico.",
      "Estruturei o funil de vendas e criei o painel de leads e campanhas, com agendamento, no-show e conversão por origem (UTM).",
      "Defini KPIs operacionais, financeiros, comerciais e de CS (Churn, Growth, LTV, MRR, NPS, Conversão) usados em reuniões executivas.",
      "Construí dashboards em Power BI e aplicações web para públicos interno e externo.",
      "Criei o Health Score de clientes, inspirado no modelo RFM, para orientar retenção, ativação e uso de funcionalidades.",
      "Desenvolvi pipelines de ETL com SQL, Python e n8n e um ERP interno que substituiu planilhas manuais, melhorando a eficiência operacional em 70%.",
    ],
    stack: ["SQL", "Python", "Power BI", "Streamlit", "n8n", "PostgreSQL", "MySQL", "Lovable", "LLMs"],
  },
  {
    company: "Unyleya Educacional",
    role: "Assistente Administrativo e Analista de Dados",
    period: "set 2024 · jul 2025",
    bullets: [
      "Construí webapp em Python, com frontend gerado no v0.dev, para gestão de propostas de novos cursos, reduzindo erros e retrabalho manual.",
      "Construí webapp de detecção de cursos similares por tema e resumo com Elasticsearch, reduzindo erros manuais em 80% e elevando a eficiência operacional em 70%.",
      "Automatizei tarefas, criei dashboards e relatórios mensais e reestruturei processos administrativos no Pipefy.",
    ],
    stack: ["Python", "FastAPI", "Elasticsearch", "Redis", "Pipefy", "v0.dev"],
  },
  {
    company: "Unyleya Educacional",
    role: "Jovem Aprendiz",
    period: "ago 2022 · jun 2024",
    bullets: [
      "Automatizei e-mails de marketing via VBA, web scraping para prospecção de leads e relatórios em Excel com Python, além do apoio administrativo.",
    ],
    stack: ["Python", "VBA", "Excel"],
  },
]
