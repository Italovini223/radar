import { describe, expect, it } from "vitest"

import { buildSeed } from "@/lib/data/seed"
import { gerarRevisoes } from "@/lib/domain/campanhas"
import type { Campanha } from "@/lib/domain/types"
import {
  carregarSnapshot,
  criarCampanha,
  marcarRevisao,
  removerCampanha,
  resetar,
} from "@/lib/server/radar-db"
import { BancoFake } from "../support/banco-fake"

const nova: Campanha = {
  id: "camp-teste",
  clientId: "patas-pet-store",
  nome: "Dia do Cliente",
  importancia: "Alta",
  inicio: "2026-09-10",
  fim: "2026-09-20",
}

describe("campanhas (tabelas novas)", () => {
  it("restaurar a demonstração grava as 3 campanhas de exemplo", async () => {
    const snap = await resetar(new BancoFake())
    expect(snap.campanhas?.map((c) => c.nome)).toEqual([
      "Black Friday",
      "Fim de semana 20% off",
      "Natal",
    ])
    expect(snap.revisoes).toHaveLength(8 + 4)
  })

  it("cria com revisões, marca como feita e desfaz", async () => {
    const banco = new BancoFake().semear(buildSeed())
    await criarCampanha(banco, nova, gerarRevisoes(nova))
    let snap = await carregarSnapshot(banco)
    expect(snap.revisoes?.filter((r) => r.campanhaId === nova.id)).toHaveLength(6)
    await marcarRevisao(banco, "camp-teste-r1", true)
    snap = await carregarSnapshot(banco)
    expect(snap.revisoes?.find((r) => r.id === "camp-teste-r1")?.feita).toBe(true)
    await removerCampanha(banco, nova.id)
    snap = await carregarSnapshot(banco)
    expect(snap.campanhas?.some((c) => c.id === nova.id)).toBe(false)
    expect(snap.revisoes?.some((r) => r.campanhaId === nova.id)).toBe(false)
  })

  it("fim antes do início é recusado", async () => {
    const banco = new BancoFake().semear(buildSeed())
    await expect(
      criarCampanha(banco, { ...nova, fim: "2026-09-01" }, [])
    ).rejects.toThrow(/fim da campanha/)
  })

  it("sem as tabelas no banco, o reset da demonstração funciona e as campanhas vêm vazias", async () => {
    const banco = new BancoFake()
    banco.falharEm("inserir", "campanhas")
    banco.falharEm("selecionar", "campanhas")
    const snap = await resetar(banco)
    expect(snap.clients).toHaveLength(10)
    expect(snap.campanhas).toEqual([])
    expect(snap.tabelasAusentes).toContain("campanhas")
  })

  it("com todas as tabelas, nenhuma aparece como ausente", async () => {
    const snap = await carregarSnapshot(new BancoFake().semear(buildSeed()))
    expect(snap.tabelasAusentes).toEqual([])
  })
})
