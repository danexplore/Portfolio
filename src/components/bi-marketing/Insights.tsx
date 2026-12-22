import { CircleAlert, Info, Lightbulb, TrendingUp } from "lucide-react"
import type { Insight } from "@/lib/bi-marketing/types"
import styles from "./dashboard.module.css"

const TONES = {
  positivo: { label: "Funcionando", Icon: TrendingUp },
  atencao: { label: "Atenção", Icon: CircleAlert },
  oportunidade: { label: "Oportunidade", Icon: Lightbulb },
  neutro: { label: "Panorama", Icon: Info },
}

export function Insights({ items }: { items: Insight[] }) {
  return (
    <section aria-labelledby="leitura-dos-dados">
      <h2 id="leitura-dos-dados" className={styles.sectionTitle}>Leitura dos dados</h2>
      <ul className={styles.insights}>
        {items.map(item => {
          const { label, Icon } = TONES[item.tone]
          return (
            <li key={item.id} data-tone={item.tone}>
              <p className={styles.tone}><Icon size={14} aria-hidden="true" />{label}</p>
              <h3>{item.title}</h3>
              <p>{item.detail}</p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
