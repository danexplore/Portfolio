import assert from "node:assert/strict"
import { test } from "node:test"
import { facts } from "./data.ts"
import {
  CHANNELS, REGIONS, byCampaign, byChannel, byMonth, delta, deltaTone, formatBRL, formatCompactBRL,
  formatPercent, funnel, insights, periods, summarize, totals,
} from "./metrics.ts"

const row = (month, over = {}) => ({
  month, region: "Sul", channel: "meta", campaign: "A",
  spend: 100, leads: 10, qualified: 5, opportunities: 3, sales: 1, attendees: 0, ...over,
})
const all = { months: 12, region: "todas", channel: "todos" }
const everyFilter = [3, 6, 12].flatMap(months =>
  ["todas", ...REGIONS].flatMap(region => ["todos", ...CHANNELS].map(channel => ({ months, region, channel }))),
)

test("base determinística cobre 24 meses", () => {
  const months = [...new Set(facts.map(fact => fact.month))].sort()
  assert.equal(months.length, 24)
  assert.equal(months[0], "2024-12")
  assert.equal(months.at(-1), "2026-11")
  // Trava contra mudança acidental nos dados: os totais da base são conhecidos.
  const { spend, leads, qualified, opportunities, sales, attendees } = totals(facts)
  assert.deepEqual(
    { spend, leads, qualified, opportunities, sales, attendees },
    { spend: 3615928, leads: 48315, qualified: 13922, opportunities: 4628, sales: 1156, attendees: 5184 },
  )
})

test("soma respeita período, regional e canal", () => {
  const sample = [row("2026-01"), row("2026-02", { region: "Nordeste", spend: 50 }), row("2026-03", { channel: "email", spend: 7 }), row("2026-04")]
  const filters = { months: 3, region: "Sul", channel: "meta" }
  assert.equal(summarize(sample, filters).current.spend, 100) // só 2026-04
  assert.equal(summarize(sample, { ...filters, region: "todas", channel: "todos" }).current.spend, 157)
})

test("totais do recorte batem com as quebras por canal, campanha e mês", () => {
  for (const filters of everyFilter) {
    const { current } = summarize(facts, filters)
    const campaigns = byCampaign(facts, filters)
    const months = byMonth(facts, filters)
    const channels = byChannel(facts, filters).filter(item => filters.channel === "todos" || item.channel === filters.channel)
    for (const key of ["spend", "leads", "sales", "attendees"]) {
      assert.equal(campaigns.reduce((sum, item) => sum + item[key], 0), current[key])
      assert.equal(months.reduce((sum, item) => sum + item.current[key], 0), current[key])
      assert.equal(channels.reduce((sum, item) => sum + item[key], 0), current[key])
    }
  }
})

test("período anterior tem a mesma duração e é o imediatamente antes", () => {
  for (const months of [3, 6, 12]) {
    const range = periods(facts, months)
    assert.equal(range.current.length, months)
    assert.equal(range.previous.length, months)
    assert.ok(range.previous.at(-1) < range.current[0])
  }
  assert.deepEqual(periods(facts, 3).previous, ["2026-06", "2026-07", "2026-08"])
  assert.equal(periods(facts, 12).previous[0], "2024-12")
  const short = [row("2026-01"), row("2026-02"), row("2026-03")]
  const summary = summarize(short, { months: 3, region: "todas", channel: "todos" })
  assert.equal(summary.previous, null)
  assert.equal(delta(summary.current.spend, summary.previous?.spend), null)
})

test("divisão por zero vira nulo e travessão", () => {
  const zero = totals([row("2026-01", { spend: 100, leads: 0, qualified: 0, opportunities: 0, sales: 0 })])
  assert.equal(zero.cpl, null)
  assert.equal(zero.conversion, null)
  assert.equal(zero.costPerSale, null)
  assert.equal(delta(5, 0), null)
  assert.equal(delta(null, 5), null)
  assert.equal(formatBRL(null), "–")
  assert.equal(formatPercent(null), "–")
})

test("recorte vazio não gera insight nem comparação inventada", () => {
  const filters = { months: 3, region: "Nordeste", channel: "eventos" }
  const summary = summarize(facts, filters)
  assert.equal(summary.isEmpty, true)
  assert.equal(summary.current.leads, 0)
  assert.equal(summary.current.cpl, null)
  assert.deepEqual(byCampaign(facts, filters), [])
  assert.deepEqual(insights(facts, filters), [])
})

test("funil é decrescente em todos os recortes", () => {
  for (const fact of facts) {
    assert.ok(fact.leads >= fact.qualified && fact.qualified >= fact.opportunities && fact.opportunities >= fact.sales)
  }
  for (const filters of everyFilter) {
    const stages = funnel(facts, filters)
    for (let index = 1; index < stages.length; index += 1) assert.ok(stages[index].value <= stages[index - 1].value)
  }
})

test("semântica da variação: custo caindo é bom", () => {
  assert.equal(deltaTone(-0.1, "down"), "good")
  assert.equal(deltaTone(0.1, "down"), "bad")
  assert.equal(deltaTone(0.1, "up"), "good")
  assert.equal(deltaTone(0.1, "neutral"), "neutral")
  assert.equal(deltaTone(null, "up"), "neutral")
})

test("formatação pt-BR", () => {
  assert.equal(formatCompactBRL(1_234_000), "R$\u00a01,2\u00a0mi")
  assert.equal(formatCompactBRL(184_300), "R$\u00a0184\u00a0mil")
  assert.equal(formatBRL(1234), "R$\u00a01.234")
  assert.equal(formatPercent(0.034), "3,4%")
})

test("de 2 a 4 insights, sem repetição, em todo recorte com dados", () => {
  for (const filters of everyFilter) {
    const list = insights(facts, filters)
    if (summarize(facts, filters).isEmpty) {
      assert.equal(list.length, 0)
      continue
    }
    assert.ok(list.length >= 2 && list.length <= 4, `${JSON.stringify(filters)}: ${list.length}`)
    assert.equal(new Set(list.map(item => item.id)).size, list.length)
    for (const item of list) assert.doesNotMatch(`${item.title} ${item.detail}`, /NaN|undefined|Infinity|null/)
  }
})

test("eficiência compara campanhas da Meta e a regra de custo acusa a alta", () => {
  const sample = ["2026-01", "2026-02", "2026-03"].map(month => row(month, { spend: 1000, leads: 100, sales: 10 }))
    .concat(["2026-01", "2026-02", "2026-03"].map(month => row(month, { campaign: "B", spend: 3000, leads: 100, sales: 5 })))
    .concat(["2026-04", "2026-05", "2026-06"].map(month => row(month, { spend: 1000, leads: 100, sales: 10 })))
    .concat(["2026-04", "2026-05", "2026-06"].map(month => row(month, { campaign: "B", spend: 6000, leads: 100, sales: 5 })))
  const list = insights(sample, { months: 3, region: "todas", channel: "todos" })
  assert.equal(list.find(item => item.id === "eficiencia").title, "Uma venda por “B” custa 12,0× a de “A”")
  const cost = list.find(item => item.id === "custo")
  assert.equal(cost.tone, "atencao")
  assert.match(cost.title, /“B” subiu 100,0%/)
})

test("a base tem diferenças para os insights acharem", () => {
  const channels = byChannel(facts, all)
  const cpl = channels.map(item => item.cpl)
  assert.ok(Math.max(...cpl) / Math.min(...cpl) > 3)
  const conversion = REGIONS.map(region => summarize(facts, { ...all, region }).current.conversion)
  assert.ok(Math.max(...conversion) / Math.min(...conversion) > 1.3)
})

test("Eventos: mês sem evento é zero, e o período anterior não some", () => {
  const filters = { months: 12, region: "todas", channel: "eventos" }
  const months = byMonth(facts, filters)
  assert.ok(months.every(item => item.previous !== null))
  assert.ok(months.some(item => item.previous.spend === 0))
  assert.ok(months.some(item => item.previous.spend > 0))
  // Base cobre o período anterior, mas nada aconteceu nele: zero, não "sem comparação".
  const sample = [row("2026-01"), row("2026-02", { channel: "eventos" })]
  const summary = summarize(sample, { months: 3, region: "todas", channel: "eventos" })
  assert.equal(summary.previous, null)
  const covered = ["2026-01", "2026-02", "2026-03", "2026-04", "2026-05"].map(month => row(month)).concat(row("2026-06", { channel: "eventos" }))
  assert.equal(summarize(covered, { months: 3, region: "todas", channel: "eventos" }).previous.spend, 0)
})

test("campanha com poucas vendas e muito gasto não fica escondida, nem é citada duas vezes", () => {
  const sample = ["2026-01", "2026-02", "2026-03"].flatMap(month => [
    row(month, { campaign: "A", spend: 1000, sales: 5 }),
    row(month, { campaign: "B", spend: 3000, sales: 3 }),
    row(month, { campaign: "C", spend: 6000, sales: 1 }),
  ])
  const list = insights(sample, { months: 3, region: "todas", channel: "todos" })
  assert.equal(list.find(item => item.id === "eficiencia").title, "Uma venda por “C” custa 30,0× a de “A”")
  assert.doesNotMatch(list.find(item => item.id === "campanha")?.title ?? "", /“C”/)
})

test("sem evidência não há recomendação: Eventos no custo, ruído na regional e no funil", () => {
  for (const filters of everyFilter) {
    for (const item of insights(facts, filters)) {
      if (item.id === "custo") assert.doesNotMatch(item.title, /de Eventos/)
      if (filters.channel === "eventos") assert.notEqual(item.id, "custo")
      if (filters.channel === "email") assert.doesNotMatch(item.detail, /mais verba|lances/)
    }
  }
  const noise = ["2026-01", "2026-02", "2026-03"].flatMap(month => [
    row(month, { region: "Sul", leads: 1000, qualified: 500, opportunities: 200, sales: 14 }),
    row(month, { region: "Sudeste", leads: 1000, qualified: 500, opportunities: 200, sales: 13 }),
  ])
  const ids = insights(noise, { months: 3, region: "todas", channel: "todos" }).map(item => item.id)
  assert.ok(!ids.includes("regional"))
})

test("a leitura regional aparece no recorte padrão", () => {
  assert.ok(insights(facts, all).some(item => item.id === "regional"))
})

test("três canais, sete campanhas na Meta, três eventos e duas de e-mail", () => {
  assert.deepEqual(CHANNELS, ["meta", "eventos", "email"])
  const count = channel => new Set(facts.filter(fact => fact.channel === channel).map(fact => fact.campaign)).size
  assert.deepEqual(CHANNELS.map(count), [7, 3, 2])
})

test("a história dos dados se mantém: custo por lead cai no geral e no Nordeste converte menos", () => {
  const { current, previous } = summarize(facts, all)
  assert.ok(current.cpl < previous.cpl)
  const rates = REGIONS.map(region => [region, summarize(facts, { ...all, region }).current.conversion])
  assert.equal(rates.sort((a, b) => a[1] - b[1])[0][0], "Nordeste")
})
