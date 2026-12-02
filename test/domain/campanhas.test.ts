import { describe, expect, it } from "vitest"

import {
  alertasDeCampanha,
  campanhasDeExemplo,
  gerarRevisoes,
  sempreAtivoAtrasado,
  statusCampanha,
  temCampanhaNoAr,
} from "@/lib/domain/campanhas"
import type { Campanha } from "@/lib/domain/types"

const HOJE = new Date(2026, 10, 13)
const base: Campanha = {
  id: "c",
  clientId: "x",
  nome: "Natal",
  importancia: "Média",
  inicio: "2026-12-01",
  fim: "2026-12-24",
}

describe("revisões geradas pela importância", () => {
  it("Alta: 6 revisões, com datas relativas ao início e ao fim", () => {
    const r = gerarRevisoes({ ...base, nome: "Black Friday", importancia: "Alta", inicio: "2026-11-11", fim: "2026-11-30" })
    expect(r.map((x) => [x.data, x.setor])).toEqual([
      ["2026-10-28", "Planejamento"],
      ["2026-11-04", "CRM"],
      ["2026-11-11", "Tráfego"],
      ["2026-11-21", "Tráfego"],
      ["2026-11-23", "Planejamento"],
      ["2026-12-07", "Planejamento"],
    ])
  })

  it("Média: 4 revisões; Baixa: nenhuma", () => {
    expect(gerarRevisoes(base).map((x) => x.data)).toEqual([
      "2026-11-21",
      "2026-12-01",
      "2026-12-19",
      "2026-12-31",
    ])
    expect(gerarRevisoes({ ...base, importancia: "Baixa" })).toEqual([])
  })
})

describe("campanhas de exemplo em 13/11/2026", () => {
  const { campanhas, revisoes } = campanhasDeExemplo()

  it("Black Friday da Aurora: uma revisão atrasada (10/11) e uma do dia (13/11) na fila", () => {
    const a = alertasDeCampanha(campanhas, revisoes, HOJE)
    expect(a.map((x) => [x.clientId, x.categoria, x.titulo])).toEqual([
      ["aurora-moda", "late", "Black Friday: Cliente aprovar os criativos da segunda semana"],
      ["aurora-moda", "near", "Black Friday: Avaliar o resultado do disparo de WhatsApp e decidir o próximo"],
    ])
  })

  it("status: no ar, começa em N dias, encerrada", () => {
    expect(statusCampanha(campanhas[0], HOJE)).toBe("no ar")
    expect(statusCampanha(campanhas[1], HOJE)).toBe("começa em 18 dias")
    expect(statusCampanha(campanhas[0], new Date(2026, 11, 1))).toBe("encerrada")
  })

  it("Meta Ads da Aurora ganha a etiqueta 'só campanha'; a promoção de baixa importância não conta", () => {
    expect(temCampanhaNoAr("aurora-moda", campanhas, HOJE)).toBe(true)
    expect(temCampanhaNoAr("lumi-acessorios", campanhas, new Date(2026, 10, 15))).toBe(false)
  })

  it("aviso de sempre ativo só quando a revisão de sempre ativo está vencida", () => {
    const daBlack = revisoes.filter((r) => r.campanhaId === "camp-aurora-black")
    expect(sempreAtivoAtrasado(daBlack, HOJE)).toBe(false)
    expect(sempreAtivoAtrasado(daBlack, new Date(2026, 10, 24))).toBe(true)
  })
})
