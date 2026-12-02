import type { Metadata } from "next"

import { CampanhasView } from "@/components/radar/campanhas-view"

export const metadata: Metadata = { title: "Campanhas" }

export default function CampanhasPage() {
  return <CampanhasView />
}
