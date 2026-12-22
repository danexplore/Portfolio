import type { Metadata } from "next"
import { Dashboard } from "@/components/bi-marketing/Dashboard"
import { Footer } from "@/components/Footer"
import { Header } from "@/components/Header"

const title = "Demo de BI de marketing"
const description =
  "Painel interativo com dados fictícios: investimento, leads, custo por lead, funil, canais, campanhas e leituras automáticas."

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/demo/bi-marketing" },
  openGraph: { title, description, url: "/demo/bi-marketing", type: "website", locale: "pt_BR" },
  twitter: { card: "summary_large_image", title, description },
}

export default function BiMarketingDemoPage() {
  return (
    <>
      <Header />
      <main id="main-content" className="flex-1">
        <Dashboard />
      </main>
      <Footer />
    </>
  )
}
