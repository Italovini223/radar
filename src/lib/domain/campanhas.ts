import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns"

import type { AlertaRadar } from "./alertas"
import { PESSOA_DO_SETOR, type SetorEquipe } from "./areas"
import type { Campanha, Importancia, RevisaoCampanha } from "./types"

/**
 * Campanhas de datas comemorativas: cada uma nasce com revisões de antes,
 * durante e depois, conforme a importância da data. Na versão final cada
 * revisão vira uma tarefa no Kalif; no app, elas são marcadas no Radar.
 */

/** Data comemorativa -> importância sugerida (editável). */
export const DATAS_COMEMORATIVAS: Record<string, Importancia> = {
  "Black Friday": "Alta",
  "Dia do Consumidor": "Alta",
  "Dia das Mães": "Alta",
  "Dia do Cliente": "Alta",
  Natal: "Média",
  "Dia dos Namorados": "Média",
  "Dia dos Pais": "Média",
  "Promoção curta": "Baixa",
}

const iso = (d: Date) => format(d, "yyyy-MM-dd")
const mais = (data: string, dias: number) => iso(addDays(parseISO(data), dias))

type Modelo = Array<[data: (c: Campanha) => string, titulo: string, setor: SetorEquipe]>

/** Alta: 6 revisões (antes, durante e depois). */
const MODELO_ALTA: Modelo = [
  [(c) => mais(c.inicio, -14), "Criativos e banners da campanha prontos", "Planejamento"],
  [(c) => mais(c.inicio, -7), "Réguas de CRM e WhatsApp programadas", "CRM"],
  [(c) => c.inicio, "Campanha no ar: Ads, site e CRM", "Tráfego"],
  [
    (c) => {
      const meio = differenceInCalendarDays(parseISO(c.fim), parseISO(c.inicio)) / 2
      return mais(c.inicio, Math.round(meio))
    },
    "Revisão de meio de campanha",
    "Tráfego",
  ],
  [(c) => mais(c.fim, -7), "Criativos de sempre ativo prontos para o pós-campanha", "Planejamento"],
  [(c) => mais(c.fim, 7), "Análise final e aprendizados", "Planejamento"],
]

/** Média: 4 revisões (antes e depois). */
const MODELO_MEDIA: Modelo = [
  [(c) => mais(c.inicio, -10), "Criativos da campanha prontos", "Planejamento"],
  [(c) => c.inicio, "Campanha no ar", "Tráfego"],
  [(c) => mais(c.fim, -5), "Criativos de sempre ativo para depois da data", "Planejamento"],
  [(c) => mais(c.fim, 7), "Análise final", "Planejamento"],
]

/** Revisões criadas automaticamente. Baixa importância: nenhuma. */
export function gerarRevisoes(c: Campanha): RevisaoCampanha[] {
  const modelo = c.importancia === "Alta" ? MODELO_ALTA : c.importancia === "Média" ? MODELO_MEDIA : []
  return modelo.map(([data, titulo, setor], i) => ({
    id: `${c.id}-r${i + 1}`,
    campanhaId: c.id,
    ordem: i + 1,
    data: data(c),
    titulo,
    setor,
    feita: false,
  }))
}

export function quantasRevisoes(importancia: Importancia): number {
  return importancia === "Alta" ? MODELO_ALTA.length : importancia === "Média" ? MODELO_MEDIA.length : 0
}

export function revisoesDa(campanhaId: string, revisoes: readonly RevisaoCampanha[]) {
  return revisoes.filter((r) => r.campanhaId === campanhaId).sort((a, b) => a.ordem - b.ordem)
}

/** Dias até a data (negativo = já passou). */
export function diasAte(data: string, hoje: Date): number {
  return differenceInCalendarDays(parseISO(data), hoje)
}

/** "no ar", "começa em N dias" ou "encerrada". */
export function statusCampanha(c: Campanha, hoje: Date): string {
  if (diasAte(c.fim, hoje) < 0) return "encerrada"
  const faltam = diasAte(c.inicio, hoje)
  if (faltam > 0) return `começa em ${faltam} ${faltam === 1 ? "dia" : "dias"}`
  return "no ar"
}

/** Campanha de importância alta ou média no ar hoje (etiqueta do Meta Ads na ficha). */
export function temCampanhaNoAr(
  clientId: string,
  campanhas: readonly Campanha[],
  hoje: Date
): boolean {
  return campanhas.some(
    (c) =>
      c.clientId === clientId &&
      c.importancia !== "Baixa" &&
      diasAte(c.inicio, hoje) <= 0 &&
      diasAte(c.fim, hoje) >= 0
  )
}

/** Revisão de "sempre ativo" vencida e não feita: a conta fica vazia depois da data. */
export function sempreAtivoAtrasado(revs: readonly RevisaoCampanha[], hoje: Date): boolean {
  return revs.some((r) => !r.feita && diasAte(r.data, hoje) < 0 && /sempre ativo/i.test(r.titulo))
}

/**
 * Revisões vencidas (atrasada) ou do dia (perto do prazo) viram alertas da
 * fila do Radar e da faixa amarela.
 */
export function alertasDeCampanha(
  campanhas: readonly Campanha[],
  revisoes: readonly RevisaoCampanha[],
  hoje: Date
): AlertaRadar[] {
  const porId = new Map(campanhas.map((c) => [c.id, c]))
  const out: AlertaRadar[] = []
  for (const r of revisoes) {
    const c = porId.get(r.campanhaId)
    if (!c || r.feita || c.importancia === "Baixa") continue
    const dias = diasAte(r.data, hoje)
    if (dias > 0) continue
    const setor = r.setor as SetorEquipe
    out.push({
      id: `campanha:${c.id}:${r.id}`,
      tipo: "campanha",
      categoria: dias < 0 ? "late" : "near",
      clientId: c.clientId,
      frenteId: null,
      titulo: `${c.nome}: ${r.titulo}`,
      motivo:
        dias < 0
          ? `Revisão da campanha atrasada desde ${format(parseISO(r.data), "dd/MM")}.`
          : "Revisão da campanha marcada para hoje.",
      responsavel: PESSOA_DO_SETOR[setor] ?? "Thereza",
      setor: setor in PESSOA_DO_SETOR ? setor : "Planejamento",
      // Ordem do protótipo: atrasadas de campanha acima das frentes "um pouco" atrasadas.
      razao: dias < 0 ? 2.1 : 1.9,
      dias: -dias,
      campanhaId: c.id,
      revisaoId: r.id,
    })
  }
  return out
}

/** Campanhas de exemplo da demonstração (13/11/2026). */
export function campanhasDeExemplo(): { campanhas: Campanha[]; revisoes: RevisaoCampanha[] } {
  const black: Campanha = {
    id: "camp-aurora-black",
    clientId: "aurora-moda",
    nome: "Black Friday",
    importancia: "Alta",
    inicio: "2026-11-11",
    fim: "2026-11-30",
  }
  const natal: Campanha = {
    id: "camp-doce-natal",
    clientId: "doce-lar",
    nome: "Natal",
    importancia: "Média",
    inicio: "2026-12-01",
    fim: "2026-12-24",
  }
  const promo: Campanha = {
    id: "camp-lumi-promo",
    clientId: "lumi-acessorios",
    nome: "Fim de semana 20% off",
    importancia: "Baixa",
    inicio: "2026-11-15",
    fim: "2026-11-16",
  }
  // A Black Friday da Aurora já está em andamento: uma revisão atrasada (10/11)
  // e uma do dia (13/11), como no protótipo.
  const passos: Array<[string, string, SetorEquipe, boolean]> = [
    ["2026-10-28", "Criativos e banners da campanha prontos", "Planejamento", true],
    ["2026-11-04", "Réguas de CRM e disparo de WhatsApp programados", "CRM", true],
    ["2026-11-10", "Cliente aprovar os criativos da segunda semana", "Planejamento", false],
    ["2026-11-11", "Campanha no ar: Ads, site e CRM", "Tráfego", true],
    ["2026-11-13", "Avaliar o resultado do disparo de WhatsApp e decidir o próximo", "CRM", false],
    ["2026-11-20", "Revisão de meio de campanha: resultado por canal", "Tráfego", false],
    ["2026-11-23", "Criativos de sempre ativo prontos para o pós-campanha", "Planejamento", false],
    ["2026-12-07", "Análise final e aprendizados para a próxima Black", "Planejamento", false],
  ]
  const revisoesBlack = passos.map(([data, titulo, setor, feita], i) => ({
    id: `${black.id}-r${i + 1}`,
    campanhaId: black.id,
    ordem: i + 1,
    data,
    titulo,
    setor,
    feita,
  }))
  return {
    campanhas: [black, natal, promo],
    revisoes: [...revisoesBlack, ...gerarRevisoes(natal), ...gerarRevisoes(promo)],
  }
}
