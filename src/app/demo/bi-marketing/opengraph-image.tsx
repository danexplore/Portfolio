import { ImageResponse } from "next/og"
import { OgCard } from "@/components/OgCard"
import { site } from "@/content/site"

export const alt = "Demo de BI de marketing"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default function Image() {
  return new ImageResponse(<OgCard eyebrow="Demo interativa · dados fictícios" title="Painel de BI de marketing" footer={site.name} />, size)
}
