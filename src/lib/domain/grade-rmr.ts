import { formatarDias } from "./opportunities"
import { ORDEM_CATEGORIA, type AlertaRadar } from "./alertas"
import { infoFrente } from "./areas"
import type { Acao, Client, EstadoFrente, Frente, StatusFrente } from "./types"

/**
 * Textos e contas da Grade "para a RMR". Puros, para testar sem renderizar.
 */

/** Célula da matriz: "69 d", "1 ano", "1 ano 7m". */
export function textoCelula(dias: number): string {
  if (dias < 365) return `${dias} d`
  const anos = Math.floor(dias / 365)
  const meses = Math.floor((dias - anos * 365) / 30)
  const base = `${anos} ${anos === 1 ? "ano" : "anos"}`
  return meses > 0 ? `${base} ${meses}m` : base
}

export interface BarraFrente {
  frente: Frente
  /** Atrasadas + críticas. */
  fora: number
  perto: number
  total: number
}

/** Uma barra por frente: fora do prazo, perto e em dia (pares contratados). */
export function barrasPorFrente(
  grade: readonly StatusFrente[],
  frentes: readonly Frente[]
): BarraFrente[] {
  return frentes.map((frente) => {
    const pares = grade.filter((g) => g.frenteId === frente.id)
    return {
      frente,
      fora: pares.filter((g) => g.estado === "atrasada" || g.estado === "critica").length,
      perto: pares.filter((g) => g.estado === "atencao").length,
      total: pares.length,
    }
  })
}

/** "Leitura da semana": a frente mais apertada (mais fora do prazo; empate, mais perto). */
export function leituraDaSemana(barras: readonly BarraFrente[]): string | null {
  const pior = [...barras].sort((a, b) => b.fora - a.fora || b.perto - a.perto)[0]
  if (!pior || (pior.fora === 0 && pior.perto === 0)) return null
  return `${pior.frente.nome} é a frente mais apertada (${pior.fora} fora do prazo, ${pior.perto} perto). Quando uma coluna inteira esquenta, o problema é de rotina do setor, não de um cliente esquecido.`
}

/** Tarefas concluídas desde a última RMR (mais recentes primeiro). */
export function resolvidosDesde(
  acoes: readonly Acao[],
  desde: string,
  ate: string,
  incluir: (a: Acao) => boolean
): Acao[] {
  return acoes
    .filter(
      (a) => a.status === "concluida" && a.data >= desde && a.data <= ate && incluir(a)
    )
    .sort((a, b) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id))
}

/** Texto da "Pauta da RMR": gravidade primeiro; quem está em dia passa rápido. */
export function textoPautaRmr(args: {
  rotuloArea: string
  clientes: readonly Client[]
  alertas: readonly AlertaRadar[]
  resolvidos: number
}): string {
  const porCliente = args.clientes
    .map((c) => {
      const as = args.alertas.filter((a) => a.clientId === c.id)
      const pior = as.length ? Math.min(...as.map((a) => ORDEM_CATEGORIA[a.categoria])) : 9
      return { c, as, pior }
    })
    .sort((a, b) => a.pior - b.pior || b.as.length - a.as.length || a.c.nome.localeCompare(b.c.nome))
  const comPontos = porCliente.filter((x) => x.as.length > 0)
  const emDia = porCliente.filter((x) => x.as.length === 0)
  const blocos = comPontos.map(
    (x) =>
      `\n${x.c.nome}\n` +
      x.as.map((a) => `• ${a.titulo}${a.consultar ? ` (consultar ${a.consultar})` : ""}`).join("\n")
  )
  return [
    `Pauta da RMR · ${args.rotuloArea}`,
    "",
    `CLIENTES COM PONTOS DE ATENÇÃO (${comPontos.length})`,
    ...blocos,
    "",
    `EM DIA, PASSAGEM RÁPIDA (${emDia.length})`,
    emDia.map((x) => x.c.nome).join(", ") || "nenhum",
    "",
    `RESOLVIDOS DESDE A ÚLTIMA RMR: ${args.resolvidos}`,
  ].join("\n")
}

/** Rótulo do prazo no cabeçalho da coluna. */
export function textoPrazoColuna(frente: Frente): string {
  if (infoFrente(frente).area === "dev" && frente.id === "desenvolvimento") return "contrato 90 d"
  return frente.prazoDias >= 365 ? `prazo ${formatarDias(frente.prazoDias)}` : `prazo ${frente.prazoDias} d`
}

export const CLASSE_ESTADO: Record<EstadoFrente, string> = {
  critica: "bg-state-crit-soft text-state-crit",
  atrasada: "bg-state-late-soft text-state-late",
  atencao: "bg-state-warn-soft text-state-warn",
  em_dia: "bg-panel-hi text-muted-foreground",
}
