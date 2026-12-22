import { type funnel, formatInt, formatPercent } from "@/lib/bi-marketing/metrics"
import styles from "./dashboard.module.css"

export function Funnel({ stages }: { stages: ReturnType<typeof funnel> }) {
  return (
    <section className={styles.panel} aria-labelledby="funil">
      <div className={styles.panelHeader}>
        <h2 id="funil">Funil de vendas</h2>
      </div>
      <ol className={styles.funnel}>
        {stages.map((stage, index) => (
          <li key={stage.key}>
            {index > 0 ? (
              <p className={styles.step}>
                ↓ {formatPercent(stage.fromPrevious)} avançam
                {stage.fromPreviousBefore !== null ? <span> (antes {formatPercent(stage.fromPreviousBefore)})</span> : null}
              </p>
            ) : null}
            <div
              className={styles.stage}
              title={`${stage.label}: ${formatInt(stage.value)}, ${formatPercent(stage.share)} dos leads`}
            >
              <p><span>{stage.label}</span><b>{formatInt(stage.value)}</b></p>
              <div className={styles.track} aria-hidden="true">
                <div data-stage={index} style={{ width: `${Math.max((stage.share ?? 0) * 100, stage.value > 0 ? 1.5 : 0)}%` }} />
              </div>
              <small>{formatPercent(stage.share)} dos leads</small>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
