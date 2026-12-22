// Dados FICTÍCIOS de uma empresa B2B imaginária. Determinísticos: o mesmo valor no servidor e no navegador.
// Só operações aritméticas e gerador com semente; nada de Date, Math.random ou funções trigonométricas.
import type { Channel, Fact, Region } from "./types"

const START_YEAR = 2024
const START_MONTH = 12 // dez/2024 até nov/2026 = 24 meses
const TOTAL_MONTHS = 24

// Sazonalidade por mês do calendário (jan..dez): fim e começo de ano fracos, março e outubro fortes.
const SEASON = [0.78, 0.88, 1.15, 1.08, 1.1, 0.95, 0.82, 1.05, 1.14, 1.18, 1.12, 0.7]

const REGIONS: { name: Region; share: number; cpl: number; close: number; growth: number }[] = [
  { name: "Sudeste", share: 0.46, cpl: 1.06, close: 1.0, growth: 0.004 },
  { name: "Sul", share: 0.23, cpl: 0.98, close: 1.2, growth: 0.003 },
  { name: "Centro-Oeste", share: 0.14, cpl: 0.95, close: 0.92, growth: 0.006 },
  { name: "Nordeste", share: 0.17, cpl: 0.82, close: 0.68, growth: 0.022 },
]

type ChannelProfile = { spend: number; cpl: number; qualify: number; advance: number; close: number }

const CHANNELS: Record<Channel, ChannelProfile> = {
  meta: { spend: 100000, cpl: 88, qualify: 0.27, advance: 0.32, close: 0.24 },
  eventos: { spend: 56000, cpl: 310, qualify: 0.52, advance: 0.45, close: 0.3 },
  email: { spend: 4500, cpl: 24, qualify: 0.3, advance: 0.3, close: 0.22 },
}

type CampaignProfile = {
  name: string
  channel: Channel
  share: number
  cpl: number
  close: number
  months?: number[] // meses do calendário em que acontece
}

const CAMPAIGNS: CampaignProfile[] = [
  { name: "Formulário instantâneo · Diagnóstico", channel: "meta", share: 0.22, cpl: 0.72, close: 0.72 },
  { name: "WhatsApp · Fale com um consultor", channel: "meta", share: 0.18, cpl: 0.95, close: 1.3 },
  { name: "Site · Pedido de orçamento", channel: "meta", share: 0.17, cpl: 1.3, close: 1.55 },
  { name: "Remarketing · Visitantes do site", channel: "meta", share: 0.1, cpl: 1.05, close: 1.8 },
  { name: "Público semelhante · Base de clientes", channel: "meta", share: 0.14, cpl: 0.9, close: 1.05 },
  { name: "Conteúdo técnico · Guia do setor", channel: "meta", share: 0.11, cpl: 0.8, close: 0.7 },
  { name: "Alcance amplo · Reconhecimento", channel: "meta", share: 0.08, cpl: 1.45, close: 0.65 },
  { name: "Newsletter mensal", channel: "email", share: 0.55, cpl: 0.9, close: 1.15 },
  { name: "Nutrição · Base inativa", channel: "email", share: 0.45, cpl: 1.15, close: 0.75 },
  { name: "Encontro de Negócios", channel: "eventos", share: 1.05, cpl: 0.94, close: 1.15, months: [3, 8, 11] },
  { name: "Feira do Setor", channel: "eventos", share: 1.3, cpl: 1.18, close: 0.78, months: [5, 10] },
  { name: "Workshop Regional", channel: "eventos", share: 0.55, cpl: 0.8, close: 1.05, months: [4, 6, 9] },
]

function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function buildFacts(): Fact[] {
  const random = seeded(20261222)
  const noise = (spread: number) => 1 - spread + random() * spread * 2
  // Arredondamento probabilístico: preserva a média mesmo em volumes pequenos.
  const count = (value: number) => Math.floor(value) + (random() < value % 1 ? 1 : 0)
  const facts: Fact[] = []

  for (let t = 0; t < TOTAL_MONTHS; t += 1) {
    const absolute = START_MONTH - 1 + t
    const calendar = (absolute % 12) + 1
    const month = `${START_YEAR + Math.floor(absolute / 12)}-${String(calendar).padStart(2, "0")}`

    for (const region of REGIONS) {
      for (const campaign of CAMPAIGNS) {
        if (campaign.months && !campaign.months.includes(calendar)) continue
        // Calendário de eventos do Nordeste termina em agosto.
        if (campaign.channel === "eventos" && region.name === "Nordeste" && calendar >= 9) continue

        const channel = CHANNELS[campaign.channel]
        let cpl = channel.cpl * campaign.cpl * region.cpl
        if (campaign.channel === "meta") cpl *= 1 - 0.008 * t // otimização contínua
        if (campaign.name.startsWith("Público semelhante") && t >= 18) cpl *= 1 + 0.085 * (t - 17) // saturação de público

        const season = campaign.channel === "eventos" ? 1 : SEASON[calendar - 1]
        const spend = Math.round(channel.spend * campaign.share * region.share * season * (1 + 0.009 * t) * noise(0.08))
        const leads = count((spend / cpl) * (1 + region.growth * t) * noise(0.1))
        const qualified = Math.min(leads, count(leads * channel.qualify * noise(0.1)))
        const opportunities = Math.min(qualified, count(qualified * channel.advance * noise(0.1)))
        const sales = Math.min(opportunities, count(opportunities * channel.close * campaign.close * region.close * noise(0.12)))
        const attendees = campaign.channel === "eventos" ? count(leads * 1.65 * noise(0.08)) : 0

        facts.push({ month, region: region.name, channel: campaign.channel, campaign: campaign.name, spend, leads, qualified, opportunities, sales, attendees })
      }
    }
  }
  return facts
}

export const facts: Fact[] = buildFacts()
