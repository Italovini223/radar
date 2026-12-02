import { describe, expect, it } from "vitest"

import { buildSeed } from "@/lib/data/seed"
import {
  carregarSnapshot,
  dispensar,
  removerAcao,
  removerDispensa,
  resetar,
} from "@/lib/server/radar-db"
import { BancoFake } from "../support/banco-fake"

const dispensa = {
  id: "dispensa-1",
  alertaId: "parada:ninho-casa-decor:crm",
  clientId: "ninho-casa-decor",
  motivo: "Cliente pausou o CRM até janeiro",
  data: "2026-11-13",
  responsavel: "Thereza",
}

describe("dispensas (tabela nova)", () => {
  it("dispensa, carrega no snapshot e desfaz", async () => {
    const banco = new BancoFake().semear(buildSeed())
    await dispensar(banco, dispensa)
    expect((await carregarSnapshot(banco)).dispensas).toEqual([dispensa])
    await removerDispensa(banco, dispensa.id)
    expect((await carregarSnapshot(banco)).dispensas).toEqual([])
  })

  it("motivo vazio é recusado", async () => {
    const banco = new BancoFake().semear(buildSeed())
    await expect(dispensar(banco, { ...dispensa, motivo: "   " })).rejects.toThrow()
  })

  it("restaurar os dados de demonstração apaga as dispensas", async () => {
    const banco = new BancoFake().semear(buildSeed())
    await dispensar(banco, dispensa)
    const snap = await resetar(banco)
    expect(snap.dispensas).toEqual([])
  })

  it("sem a tabela no banco (migração ainda não aplicada), o app continua carregando", async () => {
    const banco = new BancoFake().semear(buildSeed())
    banco.falharEm("selecionar", "dispensas")
    const snap = await carregarSnapshot(banco)
    expect(snap.clients).toHaveLength(10)
    expect(snap.dispensas).toEqual([])
  })

  it("remover ação (Desfazer de registrar ação)", async () => {
    const banco = new BancoFake().semear(buildSeed())
    const antes = (await carregarSnapshot(banco)).acoes.length
    await removerAcao(banco, "planilha-t001")
    expect((await carregarSnapshot(banco)).acoes).toHaveLength(antes - 1)
    await expect(removerAcao(banco, "nao-existe")).rejects.toThrow()
  })
})
