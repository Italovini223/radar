import { describe, expect, it } from "vitest"

import { montarPlanilha } from "@/lib/data/planilha-dataset"
import {
  alertasDaArea,
  contarUrgentes,
  ehDoPerfil,
  statusNaArea,
  type AlertaRadar,
} from "@/lib/domain/alertas"
import { perfilPorId, type AreaVisao } from "@/lib/domain/areas"
import { contaNoPrazo, contextoDoSnapshot } from "@/lib/domain/rules"
import type { Dispensa } from "@/lib/domain/types"

/**
 * Fila do Radar da versão final sobre a planilha, em 13/11/2026
 * (resultado esperado do documento de ajustes, seção 11).
 */
const s = montarPlanilha()
const HOJE = new Date(2026, 10, 13)
const ctx = contextoDoSnapshot(s)
const fila = (area: AreaVisao, dispensas: Dispensa[] = []) =>
  alertasDaArea({ ...s, dispensas, hoje: HOJE, ctx, area })
const porCategoria = (lista: AlertaRadar[]) =>
  Object.fromEntries(
    (["crit", "late", "ap", "near"] as const).map((c) => [
      c,
      lista.filter((a) => a.categoria === c).map((a) => a.id),
    ])
  )

describe("fila do Radar por área", () => {
  it("Marketing: 0 críticas, Vitta atrasada, 2 aprovações (Aurora e Bella), Ninho CRM perto", () => {
    expect(porCategoria(fila("mkt"))).toEqual({
      crit: [],
      late: ["parada:vitta-suplementos:comunicacao-site"],
      ap: ["aprovacao:aurora-moda:meta-ads", "aprovacao:bella-pele:comunicacao-site"],
      near: ["parada:ninho-casa-decor:crm"],
    })
  })

  it("Desenvolvimento: Raiz crítica (bloqueio em 24 dias), CRO de Aurora e Ninho atrasados", () => {
    const dev = fila("dev")
    expect(porCategoria(dev)).toEqual({
      crit: ["parada:raiz-organicos:desenvolvimento"],
      late: ["parada:aurora-moda:cro", "parada:ninho-casa-decor:cro"],
      ap: [],
      near: [],
    })
    expect(dev[0].motivo).toContain("O contrato bloqueia o projeto em 24 dias")
  })

  it("ordem: crítica, atrasada, aprovação, perto; dentro do nível, a mais estourada primeiro", () => {
    const todas = fila("todas")
    expect(todas.map((a) => a.categoria)).toEqual(["crit", "late", "late", "late", "ap", "ap", "near"])
    // Vitta (24/14 = 1,7) antes do CRO da Aurora (582/365 = 1,6).
    expect(todas[1].id).toBe("parada:vitta-suplementos:comunicacao-site")
  })

  it("Raiz Orgânicos (só loja em criação) nunca aparece no Marketing", () => {
    expect(fila("mkt").some((a) => a.clientId === "raiz-organicos")).toBe(false)
  })

  it("o alerta dispensado sai da fila", () => {
    const d: Dispensa = {
      id: "d1",
      alertaId: "parada:ninho-casa-decor:crm",
      clientId: "ninho-casa-decor",
      motivo: "teste",
      data: "2026-11-13",
    }
    expect(fila("mkt", [d]).some((a) => a.id === d.alertaId)).toBe(false)
  })

  it("Ads: responsável é o planejamento, com o tráfego para consultar", () => {
    const meta = fila("mkt").find((a) => a.id === "aprovacao:aurora-moda:meta-ads")
    expect(meta).toMatchObject({ responsavel: "Thereza", setor: "Planejamento" })
    const vitta = fila("mkt")[0]
    expect(vitta).toMatchObject({ responsavel: "Thereza e Juliana", setor: "Planejamento" })
  })
})

describe("Só o que é meu", () => {
  const meus = (perfil: string, area: AreaVisao) =>
    fila(area).filter((a) => ehDoPerfil(a, perfilPorId(perfil)))

  it("Thereza vê todas as frentes de marketing e as aprovações", () => {
    expect(meus("thereza", "mkt")).toHaveLength(fila("mkt").length)
  })

  it("Marina (CRM) vê só o CRM", () => {
    expect(meus("marina", "mkt").map((a) => a.id)).toEqual(["parada:ninho-casa-decor:crm"])
  })

  it("Vitor (Ads) não vê site, CRM nem aprovações", () => {
    expect(meus("vitor", "mkt")).toEqual([])
  })

  it("Luiz vê loja em criação e CRO; o selo conta críticas e atrasadas", () => {
    const l = meus("luiz", "dev")
    expect(l).toHaveLength(3)
    expect(contarUrgentes(l)).toBe(3)
  })
})

describe("status do cliente por área", () => {
  it("Aurora: atenção no Marketing (aprovação) e atenção no Desenvolvimento (CRO)", () => {
    const daAurora = (area: AreaVisao) => fila(area).filter((a) => a.clientId === "aurora-moda")
    expect(statusNaArea(daAurora("mkt"))).toBe("atencao")
    expect(statusNaArea(daAurora("dev"))).toBe("atencao")
    expect(statusNaArea([])).toBe("em_dia")
  })
})

describe("CRM: campanhas e promoções não contam no prazo", () => {
  it("WhatsApp e e-mail promocional não zeram o relógio; régua zera", () => {
    expect(contaNoPrazo({ frenteId: "crm", titulo: "Campanha de e-mail promocional" })).toBe(false)
    expect(contaNoPrazo({ frenteId: "crm", titulo: "Disparo de WhatsApp da Black" })).toBe(false)
    expect(contaNoPrazo({ frenteId: "crm", titulo: "Régua de pós-compra" })).toBe(true)
    expect(contaNoPrazo({ frenteId: "meta-ads", titulo: "Campanha promocional" })).toBe(true)
  })
})
