export type Region = "Sudeste" | "Sul" | "Centro-Oeste" | "Nordeste"
export type Channel = "google" | "linkedin" | "meta" | "eventos" | "email"

export type Filters = {
  months: 3 | 6 | 12
  region: Region | "todas"
  channel: Channel | "todos"
}

/** Uma linha por mês × regional × campanha. */
export type Fact = {
  month: string // "AAAA-MM"
  region: Region
  channel: Channel
  campaign: string
  spend: number
  leads: number
  qualified: number
  opportunities: number
  sales: number
  attendees: number
}

export type Totals = {
  spend: number
  leads: number
  qualified: number
  opportunities: number
  sales: number
  attendees: number
  cpl: number | null
  conversion: number | null // lead → venda, fração
  costPerSale: number | null
}

export type Summary = {
  current: Totals
  previous: Totals | null
  currentMonths: string[]
  previousMonths: string[]
  isEmpty: boolean
}

export type Insight = {
  id: "eficiencia" | "custo" | "funil" | "regional" | "campanha" | "lider" | "volume"
  tone: "positivo" | "atencao" | "oportunidade" | "neutro"
  title: string
  detail: string
}
