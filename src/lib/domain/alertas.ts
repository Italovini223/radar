import { formatarDias } from "./opportunities"
import {
  desdeAguardando,
  diasDesde,
  montarGrade,
  travadasDaCarteira,
  type ContextoRegras,
} from "./rules"
import {
  PESSOA_DO_SETOR,
  frenteNaArea,
  infoFrente,
  type AreaVisao,
  type PerfilEquipe,
  type SetorEquipe,
} from "./areas"
import type { Acao, Client, Dispensa, Frente, StatusFrente } from "./types"

/**
 * Fila do Radar ("Para agir hoje"), na regra da versão final:
 *
 *  - crit  : frente crítica (mais de 2x o prazo; loja com 60+ dias sem retorno)
 *  - late  : frente atrasada (acima do prazo; loja com 30+ dias sem retorno)
 *  - ap    : peça aguardando aprovação do cliente há mais de 5 dias
 *  - near  : frente perto do prazo (a partir de 80%)
 *
 * Ordem: crítica, atrasada, aguardando aprovação, perto do prazo; dentro do
 * nível, a mais estourada primeiro (dias / prazo). Derivada, nunca guardada.
 * Alertas dispensados (com justificativa) saem da fila.
 */
export type CategoriaAlerta = "crit" | "late" | "ap" | "near"
export type TipoAlerta = "parada" | "aprovacao" | "campanha"

export const ORDEM_CATEGORIA: Record<CategoriaAlerta, number> = {
  crit: 0,
  late: 1,
  ap: 2,
  near: 3,
}

export const ROTULO_CATEGORIA: Record<CategoriaAlerta, string> = {
  crit: "Crítica",
  late: "Atrasada",
  near: "Perto do prazo",
  ap: "Aguardando aprovação",
}

export interface AlertaRadar {
  /** `parada:<cliente>:<frente>`, `aprovacao:<cliente>:<frente>` ou `campanha:<campanha>:<revisao>`. */
  id: string
  tipo: TipoAlerta
  categoria: CategoriaAlerta
  clientId: string
  frenteId: string | null
  titulo: string
  motivo: string
  responsavel: string
  setor: SetorEquipe
  consultar?: string
  /** dias / prazo (ordenação dentro do nível). */
  razao: number
  dias: number | null
  /** Aprovação: ação aguardando mais antiga do par ("Cliente aprovou"). */
  acao?: Acao
  /** Campanha: ids para marcar a revisão como feita. */
  campanhaId?: string
  revisaoId?: string
}

/** "365 dias" vira "1 ano". */
export function textoPrazo(prazoDias: number): string {
  return prazoDias >= 365 ? formatarDias(prazoDias) : `${prazoDias} dias`
}

function alertaDeParada(
  s: StatusFrente,
  frente: Frente
): Omit<AlertaRadar, "id" | "clientId"> | null {
  const info = infoFrente(frente)
  const loja = s.relogio === "retorno_cliente"
  let categoria: CategoriaAlerta
  if (s.estado === "critica") categoria = "crit"
  else if (s.estado === "atrasada") categoria = "late"
  else if (s.estado === "atencao" && !loja) categoria = "near"
  else return null

  const dias = s.dias
  let titulo: string
  let motivo = info.motivo
  if (s.nunca || dias === null) {
    titulo = `${frente.nome} sem nenhuma ação registrada`
  } else if (loja) {
    titulo = `Loja em criação sem retorno do cliente há ${formatarDias(dias)}`
    const faltam = s.diasParaBloqueio ?? 0
    motivo =
      faltam > 0
        ? `O contrato bloqueia o projeto em ${faltam} ${faltam === 1 ? "dia" : "dias"}. ${info.motivo}`
        : `O prazo do contrato já foi atingido. ${info.motivo}`
  } else {
    titulo = `${frente.nome} sem ação há ${formatarDias(dias)} (prazo: ${textoPrazo(frente.prazoDias)})`
  }

  return {
    tipo: "parada",
    categoria,
    frenteId: frente.id,
    titulo,
    motivo,
    responsavel: info.responsavel,
    setor: info.setor,
    consultar: info.consultar,
    razao:
      dias === null
        ? Number.POSITIVE_INFINITY
        : dias / (loja ? frente.prazoDias : Math.max(1, frente.prazoDias)),
    dias,
  }
}

export interface EntradaAlertas {
  clients: readonly Client[]
  frentes: readonly Frente[]
  acoes: readonly Acao[]
  dispensas?: readonly Dispensa[]
  hoje: Date
  ctx: ContextoRegras
  area: AreaVisao
  /** Revisões de campanha vencidas ou do dia (bloco Campanhas). */
  extras?: readonly AlertaRadar[]
}

/** Todos os alertas da área, já ordenados por urgência. */
export function alertasDaArea(e: EntradaAlertas): AlertaRadar[] {
  const dispensados = new Set((e.dispensas ?? []).map((d) => d.alertaId))
  const frentePorId = new Map(e.frentes.map((f) => [f.id, f]))
  const out: AlertaRadar[] = []

  for (const s of montarGrade(e.clients, e.frentes, e.acoes, e.hoje, e.ctx)) {
    if (!frenteNaArea(s.frenteId, e.area)) continue
    const frente = frentePorId.get(s.frenteId)
    if (!frente || s.semHistorico) continue
    const base = alertaDeParada(s, frente)
    if (!base) continue
    const id = `parada:${s.clientId}:${s.frenteId}`
    if (dispensados.has(id)) continue
    out.push({ id, clientId: s.clientId, ...base })
  }

  // Aprovação: uma por par cliente x frente, pela peça mais antiga.
  const limite = e.ctx.limiteAprovacaoDias ?? 5
  const travadas = travadasDaCarteira(e.clients, e.acoes, e.hoje, e.ctx).sort(
    (a, b) => desdeAguardando(a).localeCompare(desdeAguardando(b))
  )
  const vistos = new Set<string>()
  for (const a of travadas) {
    if (!frenteNaArea(a.frenteId, e.area)) continue
    const id = `aprovacao:${a.clientId}:${a.frenteId}`
    if (vistos.has(id) || dispensados.has(id)) continue
    vistos.add(id)
    const dias = diasDesde(desdeAguardando(a), e.hoje)
    const setor: SetorEquipe = a.frenteId === "crm" ? "CRM" : "Planejamento"
    out.push({
      id,
      tipo: "aprovacao",
      categoria: "ap",
      clientId: a.clientId,
      frenteId: a.frenteId,
      titulo: `${a.titulo} esperando aprovação há ${formatarDias(dias)}`,
      motivo: "Peça pronta parada é resultado que não chega à loja.",
      responsavel: PESSOA_DO_SETOR[setor],
      setor,
      razao: dias / Math.max(1, limite),
      dias,
      acao: a,
    })
  }

  for (const x of e.extras ?? []) {
    if (!dispensados.has(x.id)) out.push(x)
  }

  return out.sort(
    (a, b) =>
      ORDEM_CATEGORIA[a.categoria] - ORDEM_CATEGORIA[b.categoria] ||
      (a.razao === b.razao ? 0 : a.razao > b.razao ? -1 : 1) ||
      a.id.localeCompare(b.id)
  )
}

/** O alerta entra em "Só o que é meu" do perfil? */
export function ehDoPerfil(a: AlertaRadar, perfil: PerfilEquipe): boolean {
  if (!perfil.itens) return true
  if (a.tipo === "campanha") {
    if (!perfil.itens.includes("campanha")) return false
    return !perfil.setoresCampanha || perfil.setoresCampanha.includes(a.setor)
  }
  if (a.tipo === "aprovacao") return perfil.itens.includes("aprovacao")
  return a.frenteId !== null && perfil.itens.includes(a.frenteId)
}

/** Número do selo da dock: críticas e atrasadas da pessoa. */
export function contarUrgentes(alertas: readonly AlertaRadar[]): number {
  return alertas.filter((a) => a.categoria === "crit" || a.categoria === "late").length
}

export type StatusNaArea = "critico" | "atencao" | "perto" | "em_dia"

export const ROTULO_STATUS_AREA: Record<StatusNaArea, string> = {
  critico: "Crítico",
  atencao: "Atenção",
  perto: "Perto do prazo",
  em_dia: "Em dia",
}

/** Status do cliente NA ÁREA (a Aurora pode estar crítica num lugar e em dia no outro). */
export function statusNaArea(alertasDoCliente: readonly AlertaRadar[]): StatusNaArea {
  if (alertasDoCliente.some((a) => a.categoria === "crit")) return "critico"
  if (alertasDoCliente.some((a) => a.categoria === "late" || a.categoria === "ap")) return "atencao"
  if (alertasDoCliente.length > 0) return "perto"
  return "em_dia"
}

/** Clientes que têm pelo menos uma frente contratada da área. */
export function clientesDaArea(
  clients: readonly Client[],
  frentes: readonly Frente[],
  contratado: (clientId: string, frenteId: string) => boolean,
  area: AreaVisao
): Client[] {
  const daArea = frentes.filter((f) => frenteNaArea(f.id, area))
  return clients.filter((c) => c.ativo && daArea.some((f) => contratado(c.id, f.id)))
}
