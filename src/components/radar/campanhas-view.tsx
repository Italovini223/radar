"use client"

import { useMemo, useRef, useState } from "react"
import { format, parseISO } from "date-fns"

import { BotaoCliente } from "@/components/radar/alerta-item"
import { AreaPrevista } from "@/components/radar/area-prevista"
import { avisar } from "@/components/radar/aviso"
import { ComDados } from "@/components/radar/page-states"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { temMarketing } from "@/lib/domain/areas"
import {
  DATAS_COMEMORATIVAS,
  diasAte,
  gerarRevisoes,
  quantasRevisoes,
  revisoesDa,
  sempreAtivoAtrasado,
  statusCampanha,
} from "@/lib/domain/campanhas"
import { novoId } from "@/lib/domain/checkup"
import type { Campanha, Importancia, RevisaoCampanha } from "@/lib/domain/types"
import { useRadar } from "@/lib/hooks"
import { useEntrada } from "@/lib/motion/use-entrada"
import { useVisao } from "@/lib/perfil"
import { useRadarStore } from "@/lib/store"
import { cn } from "@/lib/utils"

const dm = (iso: string) => format(parseISO(iso), "dd/MM")

const TAG_IMPORTANCIA: Record<Importancia, string> = {
  Alta: "bg-state-crit-soft text-state-crit",
  Média: "bg-state-late-soft text-state-late",
  Baixa: "bg-pill text-muted-foreground",
}

const NIVEIS: Array<{ imp: Importancia; cor: string; datas: string; revisoes: string }> = [
  {
    imp: "Alta",
    cor: "text-state-crit",
    datas: "Black Friday, Dia do Consumidor, Dia das Mães, Dia do Cliente",
    revisoes: "6 revisões: antes, durante e depois",
  },
  {
    imp: "Média",
    cor: "text-state-late",
    datas: "Natal, Dia dos Namorados, Dia dos Pais (conforme o nicho)",
    revisoes: "4 revisões: antes e depois",
  },
  {
    imp: "Baixa",
    cor: "text-muted-foreground",
    datas: "Promoções curtas, como fim de semana com 20% off",
    revisoes: "Sem acompanhamento",
  },
]

export function CampanhasView() {
  return (
    <ComDados rows={4}>
      <ConteudoCampanhas />
    </ComDados>
  )
}

/**
 * Campanhas em andamento (só Marketing): cada campanha nasce com revisões de
 * antes, durante e depois, conforme a importância da data. Revisões
 * atrasadas ou do dia também entram na fila do Radar.
 */
function ConteudoCampanhas() {
  const { campanhas, revisoes, clients, hoje } = useRadar()
  const { area } = useVisao()
  const marcarRevisao = useRadarStore((s) => s.marcarRevisao)
  const [nova, setNova] = useState(false)
  const nomes = useMemo(() => new Map(clients.map((c) => [c.id, c.nome])), [clients])
  // Movimento: entrada da tela. Antes dos retornos antecipados abaixo.
  const raiz = useRef<HTMLDivElement>(null)
  useEntrada(raiz)

  if (area === "mp") return <AreaPrevista />
  if (!temMarketing(area)) {
    return (
      <p className="rounded-[18px] bg-panel px-5 py-10 text-center text-muted-foreground">
        Campanhas são do Marketing. Troque a área (ou o &ldquo;Ver como&rdquo;) para ver esta aba.
      </p>
    )
  }

  async function alternar(r: RevisaoCampanha) {
    const ok = await marcarRevisao(r.id, !r.feita)
    if (ok) {
      avisar(r.feita ? "Revisão reaberta" : "Revisão marcada como feita", () => {
        void useRadarStore.getState().marcarRevisao(r.id, r.feita)
      })
    }
  }

  const ordenadas = [...campanhas].sort(
    (a, b) => a.inicio.localeCompare(b.inicio) || a.id.localeCompare(b.id)
  )

  return (
    <div ref={raiz} className="flex flex-col gap-[18px]">
      <div data-entra className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[1.875rem] leading-tight font-normal">Campanhas em andamento</h1>
          <p className="mt-1 text-base text-muted-foreground">
            Cada campanha nasce com revisões de antes, durante e depois, conforme a importância da
            data.
          </p>
        </div>
        <Button onClick={() => setNova(true)}>Nova campanha</Button>
      </div>

      <div data-entra className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {NIVEIS.map((n) => (
          <div key={n.imp} className="rounded-[18px] bg-panel px-5 py-[18px]">
            <div className={cn("text-xs", n.cor)}>{n.imp} importância</div>
            <div className="mt-1">{n.datas}</div>
            <div className="legenda mt-1">{n.revisoes}</div>
          </div>
        ))}
      </div>

      {ordenadas.length === 0 ? (
        <p className="rounded-[18px] bg-panel px-5 py-10 text-center text-muted-foreground">
          Nenhuma campanha cadastrada. Use &ldquo;Nova campanha&rdquo; para começar.
        </p>
      ) : null}

      {ordenadas.map((c) => {
        const nome = nomes.get(c.clientId) ?? c.clientId
        if (c.importancia === "Baixa") {
          return (
            <div
              key={c.id}
              data-entra
              className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-panel px-5 py-4"
            >
              <span className="flex flex-wrap items-center gap-2.5">
                <BotaoCliente id={c.clientId} nome={nome} />
                <b className="font-medium">{c.nome}</b>
                <span className="text-sm text-muted-foreground">
                  {dm(c.inicio)} a {dm(c.fim)}
                </span>
              </span>
              <span className="text-sm text-muted-foreground">
                Baixa importância · sem acompanhamento
              </span>
            </div>
          )
        }
        const revs = revisoesDa(c.id, revisoes)
        return (
          <section key={c.id} data-entra className="flex flex-col gap-3 rounded-[18px] bg-panel px-5 py-[18px]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="flex flex-wrap items-center gap-2.5">
                <BotaoCliente id={c.clientId} nome={nome} />
                <b className="text-base font-medium">{c.nome}</b>
                <span className="text-sm text-muted-foreground">
                  {dm(c.inicio)} a {dm(c.fim)} · {statusCampanha(c, hoje)}
                </span>
              </span>
              <span className={cn("rounded-full px-2.5 py-[3px] text-xs font-medium", TAG_IMPORTANCIA[c.importancia])}>
                {c.importancia} importância
              </span>
            </div>
            <ol>
              {revs.map((r) => {
                const df = diasAte(r.data, hoje)
                const atrasada = !r.feita && df < 0
                const deHoje = !r.feita && df === 0
                return (
                  <li
                    key={r.id}
                    className="grid grid-cols-[28px_50px_minmax(0,1fr)] items-center gap-2.5 py-1 sm:grid-cols-[28px_56px_minmax(0,1fr)_auto]"
                  >
                    <button
                      type="button"
                      onClick={() => void alternar(r)}
                      aria-pressed={r.feita}
                      aria-label={`${r.feita ? "Desmarcar" : "Marcar como feita"}: ${r.titulo}`}
                      className={cn(
                        "grid size-6 place-items-center rounded-full border-2 text-xs text-white outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                        r.feita
                          ? "border-state-ok bg-state-ok"
                          : atrasada
                            ? "border-state-crit-bar"
                            : "border-ink-3"
                      )}
                    >
                      {r.feita ? "✓" : ""}
                    </button>
                    <span
                      className={cn(
                        "tnum font-medium",
                        atrasada ? "text-state-crit" : deHoje ? "text-state-warn" : "text-muted-foreground"
                      )}
                    >
                      {dm(r.data)}
                    </span>
                    <span className={r.feita ? "text-ink-3 line-through" : undefined}>
                      {r.titulo}
                      {atrasada ? <span className="ml-1.5 text-xs text-state-crit">atrasada</span> : null}
                      {deHoje ? <span className="ml-1.5 text-xs text-state-warn">hoje</span> : null}
                    </span>
                    <small className="col-start-3 text-xs text-muted-foreground sm:col-start-auto">
                      {r.setor}
                    </small>
                  </li>
                )
              })}
            </ol>
            {sempreAtivoAtrasado(revs, hoje) ? (
              <p className="rounded-[12px] bg-state-crit-soft px-3.5 py-2.5 text-state-crit">
                Sem os criativos de sempre ativo, a conta fica vazia quando a campanha acabar.
              </p>
            ) : null}
          </section>
        )
      })}

      <p className="legenda">
        Clique no círculo para marcar uma revisão como feita. Revisões atrasadas ou de hoje também
        aparecem na fila do Radar. Na versão final, cada revisão vira uma tarefa no Kalif. Aqui elas
        são marcadas dentro do Radar porque o gerenciador do Kalif ainda não existe.
      </p>

      <Dialog open={nova} onOpenChange={setNova}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[560px]">
          {nova ? <NovaCampanha aoFechar={() => setNova(false)} /> : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}

const CAMPO =
  "w-full rounded-[12px] border border-line bg-panel px-3 py-2.5 text-base text-foreground outline-none focus-visible:outline-2 focus-visible:outline-ring"

function NovaCampanha({ aoFechar }: { aoFechar: () => void }) {
  const { clients } = useRadar()
  const criarCampanha = useRadarStore((s) => s.criarCampanha)
  const ativos = clients.filter((c) => c.ativo)
  const [cliente, setCliente] = useState(ativos[0]?.id ?? "")
  const [data, setData] = useState("Natal")
  const [inicio, setInicio] = useState("2026-12-01")
  const [fim, setFim] = useState("2026-12-24")
  const [importancia, setImportancia] = useState<Importancia>(DATAS_COMEMORATIVAS.Natal)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const n = quantasRevisoes(importancia)
  const nota =
    importancia === "Baixa"
      ? "Importância baixa: a campanha fica registrada, sem revisões."
      : `O Radar cria ${n} revisões automaticamente, com datas e responsáveis.`

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    if (!inicio || !fim || fim < inicio) {
      setErro("Confira as datas: o fim precisa ser depois do início.")
      return
    }
    const c: Campanha = {
      id: novoId("camp"),
      clientId: cliente,
      nome: data,
      importancia,
      inicio,
      fim,
    }
    const revs = gerarRevisoes(c)
    setOcupado(true)
    const ok = await criarCampanha(c, revs)
    setOcupado(false)
    if (!ok) return
    aoFechar()
    avisar(`Campanha criada com ${revs.length} ${revs.length === 1 ? "revisão" : "revisões"}`, () => {
      void useRadarStore.getState().removerCampanha(c.id)
    })
  }

  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => void salvar(e)}>
      <DialogTitle className="pr-8 text-xl">Nova campanha</DialogTitle>
      <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
        Cliente
        <select className={CAMPO} value={cliente} onChange={(e) => setCliente(e.target.value)}>
          {ativos.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
        Data comemorativa
        <select
          className={CAMPO}
          value={data}
          onChange={(e) => {
            setData(e.target.value)
            setImportancia(DATAS_COMEMORATIVAS[e.target.value] ?? "Média")
          }}
        >
          {Object.keys(DATAS_COMEMORATIVAS).map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2.5">
        <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
          Início
          <input
            type="date"
            required
            className={CAMPO}
            value={inicio}
            onChange={(e) => {
              setInicio(e.target.value)
              setErro(null)
            }}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
          Fim
          <input
            type="date"
            required
            className={CAMPO}
            value={fim}
            onChange={(e) => {
              setFim(e.target.value)
              setErro(null)
            }}
          />
        </label>
      </div>
      <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
        Importância (sugerida pela data; pode trocar)
        <select
          className={CAMPO}
          value={importancia}
          onChange={(e) => setImportancia(e.target.value as Importancia)}
        >
          <option>Alta</option>
          <option>Média</option>
          <option>Baixa</option>
        </select>
      </label>
      <p className={cn("text-sm", erro ? "text-state-crit" : "text-muted-foreground")} aria-live="polite">
        {erro ?? nota}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={ocupado}>
          Criar campanha
        </Button>
        <Button type="button" variant="ghost" onClick={aoFechar}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
