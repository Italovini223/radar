import { describe, expect, it } from "vitest"

import { montarPlanilha } from "@/lib/data/planilha-dataset"
import { alertasDaArea } from "@/lib/domain/alertas"
import { DATA_ULTIMA_RMR, frenteNaArea } from "@/lib/domain/areas"
import {
  barrasPorFrente,
  leituraDaSemana,
  resolvidosDesde,
  textoCelula,
  textoPautaRmr,
} from "@/lib/domain/grade-rmr"
import { contextoDoSnapshot, montarGrade } from "@/lib/domain/rules"

const s = montarPlanilha()
const HOJE = new Date(2026, 10, 13)
const ctx = contextoDoSnapshot(s)

describe("Grade para a RMR", () => {
  it("célula: dias, 1 ano, 1 ano e meses", () => {
    expect(textoCelula(69)).toBe("69 d")
    expect(textoCelula(389)).toBe("1 ano")
    expect(textoCelula(582)).toBe("1 ano 7m")
  })

  it("barras do Marketing: só Comunicação do site tem frente fora do prazo", () => {
    const frentes = s.frentes.filter((f) => frenteNaArea(f.id, "mkt"))
    const grade = montarGrade(s.clients, frentes, s.acoes, HOJE, ctx)
    const barras = barrasPorFrente(grade, frentes)
    expect(barras.map((b) => [b.frente.id, b.fora, b.perto])).toEqual([
      ["google-ads", 0, 0],
      ["meta-ads", 0, 0],
      ["crm", 0, 1],
      ["comunicacao-site", 1, 0],
    ])
    expect(leituraDaSemana(barras)).toMatch(/^Comunicação do site é a frente mais apertada \(1 fora do prazo, 0 perto\)/)
  })

  it("resolvidos desde a última RMR: tarefas concluídas entre 03/11 e hoje", () => {
    const r = resolvidosDesde(s.acoes, DATA_ULTIMA_RMR, "2026-11-13", () => true)
    expect(r).toHaveLength(31)
    expect(r[0].data >= r[r.length - 1].data).toBe(true)
  })

  it("pauta da RMR: gravidade primeiro, em dia no fim, com quem consultar", () => {
    const alertas = alertasDaArea({ ...s, hoje: HOJE, ctx, area: "todas" })
    const texto = textoPautaRmr({ rotuloArea: "todas as áreas", clientes: s.clients, alertas, resolvidos: 31 })
    const ordem = ["Raiz Orgânicos", "Aurora Moda", "Vitta Suplementos"].map((n) => texto.indexOf(`\n${n}\n`))
    expect(ordem.every((i, k) => i > 0 && (k === 0 || i > ordem[k - 1]))).toBe(true)
    expect(texto).toContain("EM DIA, PASSAGEM RÁPIDA (")
    expect(texto).toContain("RESOLVIDOS DESDE A ÚLTIMA RMR: 31")
  })
})
