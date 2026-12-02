"use client"

import { Suspense, use, useMemo, useRef, useState } from "react"
import Link from "next/link"

import { RotuloCategoria } from "@/components/radar/alerta-item"
import { concluirRevisao, registrarAcaoHoje } from "@/components/radar/acoes-alerta"
import { AreaPrevista } from "@/components/radar/area-prevista"
import {
  DialogoAlerta,
  copiarTexto,
  type ModoDialogo,
} from "@/components/radar/dialogos-alerta"
import { ComDados, PageSkeleton } from "@/components/radar/page-states"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import {
  ROTULO_STATUS_AREA,
  statusNaArea,
  textoPrazo,
  type AlertaRadar,
  type StatusNaArea,
} from "@/lib/domain/alertas"
import { ROTULO_AREA, frenteNaArea, infoFrente, temMarketing } from "@/lib/domain/areas"
import { diasAte, revisoesDa, temCampanhaNoAr } from "@/lib/domain/campanhas"
import { formatarDias } from "@/lib/domain/opportunities"
import { pessoaDe } from "@/lib/domain/pessoas"
import type { Frente, StatusFrente } from "@/lib/domain/types"
import { useRadar } from "@/lib/hooks"
import { useEntrada } from "@/lib/motion/use-entrada"
import { useFlipLista } from "@/lib/motion/use-flip-lista"
import { useAlertas, useVisao } from "@/lib/perfil"
import { cn } from "@/lib/utils"

const TAG_STATUS: Record<StatusNaArea, string> = {
  critico: "bg-state-crit-soft text-state-crit",
  atencao: "bg-state-late-soft text-state-late",
  perto: "bg-state-warn-soft text-state-warn",
  em_dia: "bg-pill text-state-ok",
}

const TAG_ESTADO: Record<StatusFrente["estado"], string> = {
  critica: "bg-state-crit-soft text-state-crit",
  atrasada: "bg-state-late-soft text-state-late",
  atencao: "bg-state-warn-soft text-state-warn",
  em_dia: "bg-panel-hi text-muted-foreground",
}

const BARRA_ESTADO: Record<StatusFrente["estado"], string> = {
  critica: "bg-state-crit-bar",
  atrasada: "bg-state-late-bar",
  atencao: "bg-brand",
  em_dia: "bg-ink-3",
}

/** "2026-11-03" -> "03/11". */
const diaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

export function FichaView({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton rows={4} />}>
      <Carregador params={params} />
    </Suspense>
  )
}

function Carregador({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  return (
    <ComDados rows={4}>
      <Conteudo id={id} />
    </ComDados>
  )
}

interface ItemHistorico {
  data: string
  texto: string
  quem?: string
  chave: string
}

/**
 * Ficha do cliente (no lugar da aba Clientes): status NA ÁREA, frentes com o
 * tempo desde a última ação e a barra até o prazo, alertas abertos e o
 * histórico (ações, atribuições e dispensas com justificativa).
 */
function Conteudo({ id }: { id: string }) {
  const { clients, frentes, grade, acoes, atribuicoes, dispensas, campanhas, revisoes, hoje } = useRadar()
  const { todos } = useAlertas()
  const { area, perfil } = useVisao()
  const [aberto, setAberto] = useState<{ alerta: AlertaRadar; modo: ModoDialogo } | null>(null)
  const [pauta, setPauta] = useState(false)
  const [ocupado, setOcupado] = useState<string | null>(null)

  const cliente = clients.find((c) => c.id === id)
  const linhas = useMemo(
    () => grade.filter((g) => g.clientId === id && frenteNaArea(g.frenteId, area)),
    [grade, id, area]
  )
  const alertas = useMemo(() => todos.filter((a) => a.clientId === id), [todos, id])

  const historico = useMemo<ItemHistorico[]>(() => {
    const itens: ItemHistorico[] = []
    for (const a of acoes) {
      if (a.clientId !== id || !frenteNaArea(a.frenteId, area)) continue
      if (a.status === "em_andamento") continue
      itens.push({
        chave: a.id,
        data: a.status === "aguardando_aprovacao" ? (a.aguardandoDesde ?? a.data) : a.data,
        texto:
          a.status === "aguardando_aprovacao"
            ? `${a.titulo}: enviado para aprovação do cliente`
            : a.titulo,
        quem: pessoaDe(a.responsavel)?.nome,
      })
    }
    for (const t of atribuicoes) {
      if (!t.oportunidadeId.includes(`:${id}:`)) continue
      const frenteId = t.oportunidadeId.split(":")[2]
      if (frenteId && !frenteNaArea(frenteId, area)) continue
      itens.push({ chave: `atr-${t.oportunidadeId}`, data: t.data, texto: t.texto })
    }
    for (const d of dispensas) {
      if (d.clientId !== id) continue
      itens.push({
        chave: d.id,
        data: d.data,
        texto: `Alerta dispensado: ${d.motivo}`,
        quem: d.responsavel,
      })
    }
    return itens.sort((a, b) => b.data.localeCompare(a.data) || b.chave.localeCompare(a.chave))
  }, [acoes, atribuicoes, dispensas, id, area])

  // Movimento: entrada da tela (blocos e barras) e histórico que acende a
  // ação recém-registrada. Antes do retorno antecipado abaixo.
  const raiz = useRef<HTMLDivElement>(null)
  const historicoRef = useRef<HTMLOListElement>(null)
  useEntrada(raiz)
  useFlipLista(historicoRef, historico.slice(0, 30).map((h) => h.chave).join("|"), {
    destaqueEntrada: true,
  })

  if (area === "mp") return <AreaPrevista />

  const voltar = (
    <Button variant="ghost" asChild className="self-start">
      <Link href="/grade">← Voltar para a Grade</Link>
    </Button>
  )

  if (!cliente || linhas.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        {voltar}
        <p className="rounded-[18px] bg-panel px-5 py-10 text-center text-muted-foreground">
          {cliente
            ? `${cliente.nome} não tem frentes na área ${area === "todas" ? "atual" : ROTULO_AREA[area]}.`
            : "Cliente não encontrado."}
        </p>
      </div>
    )
  }

  const status = statusNaArea(alertas)
  const campanhasDoCliente = temMarketing(area)
    ? campanhas.filter((c) => c.clientId === id && c.importancia !== "Baixa")
    : []
  const soCampanha = temCampanhaNoAr(id, campanhas, hoje)
  const diaMesCampanha = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
  const frentePorId = new Map(frentes.map((f) => [f.id, f]))
  const equipe = area === "dev" ? "gestão do projeto: Luiz" : "planejamento: Thereza e Juliana"

  async function registrar(f: Frente) {
    if (!cliente) return
    setOcupado(f.id)
    await registrarAcaoHoje(cliente.nome, cliente.id, f, perfil.nome)
    setOcupado(null)
  }

  const textoPauta = [
    `Pauta · ${cliente.nome}`,
    "",
    alertas.length
      ? `Pontos de atenção:\n${alertas.map((a) => `• ${a.titulo}`).join("\n")}`
      : "Sem alertas abertos.",
    ...(campanhasDoCliente.length
      ? [
          "",
          "Campanhas:",
          ...campanhasDoCliente.map((c) => {
            const revs = revisoesDa(c.id, revisoes)
            const proxima = revs.find((r) => !r.feita) ?? revs[revs.length - 1]
            return `• ${c.nome} (${diaMesCampanha(c.inicio)} a ${diaMesCampanha(c.fim)})${proxima ? `: próxima revisão ${diaMesCampanha(proxima.data)}` : ""}`
          }),
        ]
      : []),
    "",
    "Oportunidades para propor:",
    alertas
      .filter((a) => a.tipo === "parada" && a.frenteId)
      .map((a) => `• ${frentePorId.get(a.frenteId!)?.nome ?? a.frenteId}`)
      .join("\n") || "• nenhuma no momento",
  ].join("\n")

  return (
    <div ref={raiz} className="flex flex-col gap-[18px]">
      {voltar}
      <div data-entra className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[1.875rem] leading-tight font-normal">{cliente.nome}</h1>
            <span className={cn("rounded-full px-2.5 py-[3px] text-xs font-medium", TAG_STATUS[status])}>
              {ROTULO_STATUS_AREA[status]}
            </span>
          </div>
          <p className="mt-1 text-base text-muted-foreground">
            {cliente.nicho} · {equipe} · status na área{" "}
            {area === "todas" ? "(todas)" : ROTULO_AREA[area]}
          </p>
        </div>
        <Button onClick={() => setPauta(true)}>Preparar pauta da reunião</Button>
      </div>

      <div className="flex flex-wrap items-start gap-4">
        <section data-entra className="min-w-0 flex-[999_1_540px] rounded-[18px] bg-panel px-5 py-[18px]">
          <h2 className="text-base">Frentes · tempo desde a última ação</h2>
          {linhas.map((s) => {
            const f = frentePorId.get(s.frenteId)
            if (!f) return null
            return (
              <LinhaFrente
                key={f.id}
                frente={f}
                s={s}
                ocupado={ocupado === f.id}
                soCampanha={f.id === "meta-ads" && soCampanha}
                aoRegistrar={() => void registrar(f)}
              />
            )
          })}
        </section>

        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          <section data-entra className="flex flex-col gap-2.5 rounded-[18px] bg-panel px-5 py-[18px]">
            <h2 className="text-base">
              {alertas.length} {alertas.length === 1 ? "alerta aberto" : "alertas abertos"}
            </h2>
            {alertas.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum alerta. Cliente em dia.</p>
            ) : (
              alertas.map((a) => (
                <div key={a.id} className="rounded-[14px] bg-panel-hi px-3.5 py-3">
                  <RotuloCategoria categoria={a.categoria} />
                  <div className="mt-1 text-sm font-medium">{a.titulo}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {a.tipo === "campanha" ? (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => a.revisaoId && void concluirRevisao(a.revisaoId)}
                        >
                          Marcar como feito
                        </Button>
                        <Button variant="ghost" size="sm" asChild>
                          <Link href="/campanhas">Ver campanha</Link>
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setAberto({ alerta: a, modo: a.tipo === "aprovacao" ? "cobrar" : "proposta" })
                          }
                        >
                          {a.tipo === "aprovacao" ? "Cobrar cliente" : "Ver proposta"}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setAberto({ alerta: a, modo: "dispensar" })}
                        >
                          Dispensar
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </section>

          {campanhasDoCliente.length ? (
            <section data-entra className="flex flex-col gap-2.5 rounded-[18px] bg-panel px-5 py-[18px]">
              <h2 className="text-base">Campanhas</h2>
              {campanhasDoCliente.map((c) => {
                const atrasadas = revisoesDa(c.id, revisoes).filter(
                  (r) => !r.feita && diasAte(r.data, hoje) < 0
                ).length
                return (
                  <Link
                    key={c.id}
                    href="/campanhas"
                    className="flex flex-col gap-0.5 rounded-[14px] bg-state-warn-soft px-4 py-3 outline-none hover:brightness-[.98] focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <b className="font-medium">
                      {c.nome} · {diaMesCampanha(c.inicio)} a {diaMesCampanha(c.fim)}
                    </b>
                    <span className="text-sm text-state-warn">
                      {atrasadas
                        ? `${atrasadas} ${atrasadas === 1 ? "revisão atrasada" : "revisões atrasadas"}`
                        : "Revisões em dia"}
                    </span>
                  </Link>
                )
              })}
            </section>
          ) : null}

          <section data-entra className="flex flex-col gap-2 rounded-[18px] bg-panel px-5 py-[18px]">
            <h2 className="text-base">Histórico</h2>
            {historico.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sem registros ainda.</p>
            ) : (
              <ol ref={historicoRef} className="relative flex max-h-[420px] flex-col gap-2 overflow-y-auto pr-1">
                {historico.slice(0, 30).map((h) => (
                  <li key={h.chave} data-flip-id={h.chave} className="grid grid-cols-[48px_1fr] gap-2.5 text-sm">
                    <span className="tnum text-muted-foreground">{diaMes(h.data)}</span>
                    <span>
                      {h.texto}
                      {h.quem ? <span className="text-muted-foreground"> · {h.quem}</span> : null}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </aside>
      </div>

      <DialogoAlerta
        alerta={aberto?.alerta ?? null}
        modo={aberto?.modo ?? "proposta"}
        aoFechar={() => setAberto(null)}
      />

      <Dialog open={pauta} onOpenChange={setPauta}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[560px]">
          <PautaReuniao titulo={cliente.nome} inicial={textoPauta} aoFechar={() => setPauta(false)} />
        </DialogContent>
      </Dialog>

    </div>
  )
}

function LinhaFrente({
  frente,
  s,
  ocupado,
  soCampanha,
  aoRegistrar,
}: {
  frente: Frente
  s: StatusFrente
  ocupado: boolean
  /** Meta Ads com campanha no ar: o sempre ativo pode estar parado. */
  soCampanha: boolean
  aoRegistrar: () => void
}) {
  const info = infoFrente(frente)
  const loja = s.relogio === "retorno_cliente" || frente.id === "desenvolvimento"
  // Barra: metade = prazo, cheia = 2x o prazo. Loja: cheia = bloqueio (90 dias).
  const referencia = loja ? 45 : frente.prazoDias
  const largura = s.dias === null ? 100 : Math.min(100, (s.dias / (2 * referencia)) * 100)
  const tag = s.semHistorico
    ? "sem histórico"
    : s.dias === null
      ? "nunca teve ação"
      : `${formatarDias(s.dias)}${loja ? " sem retorno" : ""} · ${loja ? "bloqueio em 90 dias" : `prazo ${textoPrazo(frente.prazoDias)}`}`

  return (
    <div className="flex flex-col gap-2 border-b border-line py-3.5 last:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-2">
          <b className="font-medium">{frente.nome}</b>
          {soCampanha ? (
            <span className="rounded-full bg-state-warn-soft px-2.5 py-[3px] text-xs font-medium text-state-warn">
              Últimas ações: só campanha
            </span>
          ) : null}
        </span>
        <span
          className={cn(
            "rounded-full px-2.5 py-[3px] text-xs font-medium",
            s.semHistorico ? TAG_ESTADO.em_dia : TAG_ESTADO[s.estado]
          )}
        >
          {tag}
        </span>
      </div>
      <div className="relative h-1.5 rounded-[3px] bg-line" aria-hidden>
        {s.semHistorico ? null : (
          <i
            data-cresce
            className={cn("absolute inset-y-0 left-0 block rounded-[3px]", BARRA_ESTADO[s.estado])}
            style={{ width: `${largura}%` }}
          />
        )}
        <s className="absolute -top-[3px] -bottom-[3px] left-1/2 block w-0.5 bg-ink" />
      </div>
      <div className="text-sm text-muted-foreground">
        Responsável: {info.responsavel} · {info.setor}
        {info.consultar ? ` · consultar: ${info.consultar}` : ""}
      </div>
      <div>
        <Button variant="outline" size="sm" disabled={ocupado} onClick={aoRegistrar}>
          Registrar ação hoje
        </Button>
      </div>
    </div>
  )
}

function PautaReuniao({
  titulo,
  inicial,
  aoFechar,
}: {
  titulo: string
  inicial: string
  aoFechar: () => void
}) {
  const [texto, setTexto] = useState(inicial)
  return (
    <div className="flex flex-col gap-4">
      <DialogTitle className="pr-8 text-xl">Pauta da reunião · {titulo}</DialogTitle>
      <Textarea
        aria-label="Pauta da reunião"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        className="min-h-64 w-full rounded-[12px] border border-line bg-panel px-3 py-2.5 text-base"
      />
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void copiarTexto(texto)}>Copiar pauta</Button>
        <Button variant="ghost" onClick={aoFechar}>
          Fechar
        </Button>
      </div>
    </div>
  )
}
