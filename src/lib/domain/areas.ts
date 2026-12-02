/**
 * Áreas, perfis e responsáveis do Radar (versão final).
 *
 * Cada frente pertence a uma ÁREA (Marketing, Desenvolvimento, Marketplace).
 * Cada pessoa vê só a própria área; na versão final o perfil vem do login do
 * Kalif, e no app o seletor "Ver como" simula isso. Só os nomes da equipe são
 * reais; os clientes continuam fictícios.
 */

export type Area = "mkt" | "dev" | "mp"
/** Área em exibição: uma área ou "todas" (só a Gestão escolhe). */
export type AreaVisao = Area | "todas"

export const ROTULO_AREA: Record<Area, string> = {
  mkt: "Marketing",
  dev: "Desenvolvimento",
  mp: "Marketplace",
}

export const OPCOES_AREA: Array<{ id: AreaVisao; rotulo: string }> = [
  { id: "todas", rotulo: "Todas as áreas" },
  { id: "mkt", rotulo: "Marketing" },
  { id: "dev", rotulo: "Desenvolvimento" },
  { id: "mp", rotulo: "Marketplace" },
]

/** Setor responsável (como a equipe fala), diferente do `Setor` do dado. */
export type SetorEquipe =
  | "Planejamento"
  | "Tráfego"
  | "CRM"
  | "Gestão de Projetos"
  | "Web design"

export const SETORES_DA_AREA: Record<Area, SetorEquipe[]> = {
  mkt: ["Planejamento", "Tráfego", "CRM"],
  dev: ["Gestão de Projetos", "Web design"],
  mp: [],
}

/** Quem responde por cada setor nas revisões e cobranças. */
export const PESSOA_DO_SETOR: Record<SetorEquipe, string> = {
  Planejamento: "Thereza",
  Tráfego: "Vitor",
  CRM: "Marina",
  "Gestão de Projetos": "Luiz",
  "Web design": "Fernando",
}

export interface InfoFrente {
  area: Area
  /** Nome curto para grade, barras e títulos. */
  curto: string
  responsavel: string
  setor: SetorEquipe
  /** Quem consultar antes de propor (gestores de tráfego nas frentes de Ads). */
  consultar?: string
  /** Por que a frente parada importa (uma linha, no alerta). */
  motivo: string
  /** Rascunho para o cliente: fala da oportunidade, NUNCA dos dias parados. */
  rascunho: (cliente: string) => string
}

/**
 * Metadados por frente (id do dado). O planejamento recebe os alertas de Ads
 * porque é quem toma a iniciativa; o gestor de tráfego aparece como
 * "consultar".
 */
export const INFO_FRENTE: Record<string, InfoFrente> = {
  "google-ads": {
    area: "mkt",
    curto: "Google Ads",
    responsavel: "Thereza e Juliana",
    setor: "Planejamento",
    consultar: "Vitor",
    motivo: "Anúncios e palavras-chave desatualizados perdem relevância.",
    rascunho: (c) =>
      `Olá! Preparamos uma revisão das campanhas de Google Ads da ${c}: atualizar os anúncios com as coleções atuais e ajustar as palavras-chave para a próxima temporada. Podemos apresentar na próxima reunião?`,
  },
  "meta-ads": {
    area: "mkt",
    curto: "Meta Ads",
    responsavel: "Thereza e Juliana",
    setor: "Planejamento",
    consultar: "Vitor e Yan",
    motivo: "Criativos repetidos cansam o público e encarecem o resultado.",
    rascunho: (c) =>
      `Olá! Queremos renovar os criativos de Meta Ads da ${c} com os produtos em destaque e novos formatos, para manter o público engajado. Podemos alinhar esta semana?`,
  },
  crm: {
    area: "mkt",
    curto: "CRM",
    responsavel: "Marina",
    setor: "CRM",
    motivo: "Réguas paradas deixam de recuperar carrinhos e reativar clientes.",
    rascunho: (c) =>
      `Olá! Preparamos uma revisão das automações de e-mail da ${c}: carrinho abandonado, pós-compra e reativação de clientes inativos. Podemos apresentar na próxima reunião?`,
  },
  "comunicacao-site": {
    area: "mkt",
    curto: "Comunicação do site",
    responsavel: "Thereza e Juliana",
    setor: "Planejamento",
    motivo: "Vitrine e banners fora do ritmo das campanhas.",
    rascunho: (c) =>
      `Olá! Separamos uma atualização da vitrine e dos banners da ${c} para acompanhar as próximas campanhas. Podemos te mostrar a proposta?`,
  },
  desenvolvimento: {
    area: "dev",
    curto: "Loja em criação",
    responsavel: "Luiz",
    setor: "Gestão de Projetos",
    motivo: "Hoje ninguém é avisado.",
    rascunho: (c) =>
      `Olá! A loja da ${c} está pronta para seguir e precisamos só do seu retorno sobre as pendências para continuar. Podemos marcar 15 minutos esta semana?`,
  },
  cro: {
    area: "dev",
    curto: "CRO",
    responsavel: "Fernando e Luiz",
    setor: "Web design",
    motivo: "Página de produto e checkout sem melhoria há muito tempo.",
    rascunho: (c) =>
      `Olá! Queremos fazer uma análise de conversão da loja da ${c}, olhando página de produto e checkout, e trazer melhorias priorizadas. Podemos agendar?`,
  },
}

/** Frente desconhecida (dado antigo): trata como Marketing, sem consultar. */
export function infoFrente(f: { id: string; nome: string }): InfoFrente {
  return (
    INFO_FRENTE[f.id] ?? {
      area: "mkt",
      curto: f.nome,
      responsavel: "Planejamento",
      setor: "Planejamento",
      motivo: "Frente sem ação dentro do prazo.",
      rascunho: (c) =>
        `Olá! Preparamos uma proposta de ${f.nome} para a ${c}. Podemos apresentar na próxima reunião?`,
    }
  )
}

export function areaDaFrente(frenteId: string): Area {
  return INFO_FRENTE[frenteId]?.area ?? "mkt"
}

export function frenteNaArea(frenteId: string, area: AreaVisao): boolean {
  return area === "todas" || areaDaFrente(frenteId) === area
}

/** Aprovações e campanhas são só do Marketing (aparecem em Marketing e em Todas). */
export function temMarketing(area: AreaVisao): boolean {
  return area === "mkt" || area === "todas"
}

/** Tipo de item da fila que uma pessoa pode "ter como seu". */
export type ItemFila = string | "aprovacao" | "campanha"

export interface PerfilEquipe {
  id: string
  nome: string
  /** "Thereza · Planejamento" */
  rotulo: string
  /** null = Gestão (escolhe a área). */
  area: Area | null
  /** Frentes (ids), "aprovacao" e "campanha" que entram em "Só o que é meu". null = tudo. */
  itens: ItemFila[] | null
  /** Se definido, das revisões de campanha só as destes setores. */
  setoresCampanha?: SetorEquipe[]
}

const MKT_TODAS = ["google-ads", "meta-ads", "crm", "comunicacao-site", "aprovacao", "campanha"]

export const PERFIS: PerfilEquipe[] = [
  { id: "thereza", nome: "Thereza", rotulo: "Thereza · Planejamento", area: "mkt", itens: MKT_TODAS },
  { id: "juliana", nome: "Juliana", rotulo: "Juliana · Planejamento", area: "mkt", itens: MKT_TODAS },
  {
    id: "vitor",
    nome: "Vitor",
    rotulo: "Vitor · Google e Meta Ads",
    area: "mkt",
    itens: ["google-ads", "meta-ads", "campanha"],
    setoresCampanha: ["Tráfego"],
  },
  {
    id: "yan",
    nome: "Yan",
    rotulo: "Yan · Meta Ads",
    area: "mkt",
    itens: ["meta-ads", "campanha"],
    setoresCampanha: ["Tráfego"],
  },
  {
    id: "marina",
    nome: "Marina",
    rotulo: "Marina · CRM",
    area: "mkt",
    itens: ["crm", "campanha"],
    setoresCampanha: ["CRM"],
  },
  { id: "luiz", nome: "Luiz", rotulo: "Luiz · Gestão de Projetos", area: "dev", itens: ["desenvolvimento", "cro"] },
  { id: "fernando", nome: "Fernando", rotulo: "Fernando · Web design", area: "dev", itens: ["cro", "desenvolvimento"] },
  { id: "gestao", nome: "Gestão", rotulo: "Gestão · todas as áreas", area: null, itens: null },
]

export const PERFIL_PADRAO = PERFIS[0]

export function perfilPorId(id: string | null | undefined): PerfilEquipe {
  return PERFIS.find((p) => p.id === id) ?? PERFIL_PADRAO
}

/** Área efetiva: a do perfil, ou a escolhida pela Gestão. */
export function areaEfetiva(perfil: PerfilEquipe, escolhida: AreaVisao): AreaVisao {
  return perfil.area ?? escolhida
}

/** Data da última RMR (reunião mensal de resultados) da demonstração. */
export const DATA_ULTIMA_RMR = "2026-11-03"
