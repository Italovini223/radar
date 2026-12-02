"use client"

import { useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { AreaPrevista } from "@/components/radar/area-prevista"
import { copiarTexto } from "@/components/radar/dialogos-alerta"
import { ComDados } from "@/components/radar/page-states"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { DATA_ULTIMA_RMR, ROTULO_AREA, frenteNaArea } from "@/lib/domain/areas"
import {
  CLASSE_ESTADO,
  barrasPorFrente,
  leituraDaSemana,
  resolvidosDesde,
  textoCelula,
  textoPautaRmr,
  textoPrazoColuna,
} from "@/lib/domain/grade-rmr"
import { formatarDias } from "@/lib/domain/opportunities"
import { toISODate } from "@/lib/domain/rules"
import type { StatusFrente } from "@/lib/domain/types"
import { useRadar } from "@/lib/hooks"
import { Numero } from "@/lib/motion/numero"
import { useEntrada } from "@/lib/motion/use-entrada"
import { useAlertas } from "@/lib/perfil"
import { cn } from "@/lib/utils"

/** "2026-11-03" -> "03/11". */
const diaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

export function GradeView() {
  return (
    <ComDados rows={6}>
      <ConteudoGrade />
    </ComDados>
  )
}

/**
 * Grade da carteira, "para a RMR": o que foi resolvido desde a última reunião,
 * onde a agência está falhando frente por frente, e a matriz cliente x frente
 * colorida pelo nível. Clicar no cliente ou na célula abre a ficha.
 */
function ConteudoGrade() {
  const router = useRouter()
  const { clients, frentes: todas, grade: gradeToda, acoes, hoje } = useRadar()
  const { todos: alertas, area } = useAlertas()
  const [pautaAberta, setPautaAberta] = useState(false)
  // Movimento: entrada da tela (blocos e barras). Antes do retorno antecipado.
  const raiz = useRef<HTMLDivElement>(null)
  useEntrada(raiz)

  const frentes = useMemo(() => todas.filter((f) => frenteNaArea(f.id, area)), [todas, area])
  const grade = useMemo(
    () => gradeToda.filter((g) => frenteNaArea(g.frenteId, area)),
    [gradeToda, area]
  )
  const clientes = useMemo(
    () => clients.filter((c) => c.ativo && grade.some((g) => g.clientId === c.id)),
    [clients, grade]
  )
  const celula = useMemo(() => {
    const m = new Map<string, StatusFrente>()
    for (const g of grade) m.set(`${g.clientId}|${g.frenteId}`, g)
    return m
  }, [grade])

  if (area === "mp") return <AreaPrevista />

  const nome = new Map(clients.map((c) => [c.id, c.nome]))
  const nomeFrente = new Map(todas.map((f) => [f.id, f.nome]))
  const idsClientes = new Set(clientes.map((c) => c.id))
  const resolvidos = resolvidosDesde(
    acoes,
    DATA_ULTIMA_RMR,
    toISODate(hoje),
    (a) => idsClientes.has(a.clientId) && frenteNaArea(a.frenteId, area)
  )
  const abertos = alertas.filter((a) => a.categoria !== "near")
  const barras = barrasPorFrente(grade, frentes)
  const leitura = leituraDaSemana(barras)
  const rotuloArea = area === "todas" ? "todas as áreas" : ROTULO_AREA[area]
  const colunas = { gridTemplateColumns: `minmax(150px,1.6fr) repeat(${frentes.length}, minmax(84px,1fr))` }

  return (
    <div ref={raiz} className="flex flex-col gap-[18px]">
      <div data-entra className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[1.875rem] leading-tight font-normal">Grade da carteira</h1>
          <p className="mt-1 text-base text-muted-foreground">
            Para a RMR · onde a agência está falhando, frente por frente
          </p>
        </div>
        <Button onClick={() => setPautaAberta(true)}>Pauta da RMR</Button>
      </div>

      <section data-entra className="flex flex-col gap-3 rounded-[18px] bg-panel px-5 py-[18px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base">Desde a última RMR ({diaMes(DATA_ULTIMA_RMR)})</h2>
          <span className="text-sm text-muted-foreground">substitui o repasse da RQR</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-[14px] bg-panel-hi px-4 py-3.5">
            <div className="text-xs text-state-ok">✓ Resolvidos</div>
            <Numero
              valor={resolvidos.length}
              chave="grade:resolvidos"
              className="tnum text-[1.75rem] leading-tight font-normal"
            />
            <span className="ml-1.5 text-xs text-muted-foreground">tarefas concluídas</span>
            <ul className="mt-1.5 flex flex-col gap-1">
              {resolvidos.slice(0, 5).map((a) => (
                <li key={a.id} className="text-sm text-muted-foreground">
                  <span className="text-foreground">{nome.get(a.clientId)}</span> ·{" "}
                  {nomeFrente.get(a.frenteId)}: {a.titulo} · {diaMes(a.data)}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-[14px] bg-panel-hi px-4 py-3.5">
            <div className="text-xs text-state-crit">▲ Ainda abertos</div>
            <Numero
              valor={abertos.length}
              chave="grade:abertos"
              className="tnum text-[1.75rem] leading-tight font-normal"
            />
            <ul className="mt-1.5 flex flex-col gap-1">
              {abertos.slice(0, 5).map((a) => (
                <li key={a.id} className="text-sm text-muted-foreground">
                  <span className="text-foreground">{nome.get(a.clientId)}</span> · {a.titulo}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="legenda">
          A RQR só precisa discutir o que ficou aberto. O resto o Radar já confirmou pelas tarefas
          concluídas.
        </p>
      </section>

      <section data-entra className="flex flex-col gap-3.5 rounded-[18px] bg-panel px-5 py-[18px]">
        <h2 className="text-base">Alertas por frente</h2>
        <div className="grid grid-cols-2 gap-[18px] sm:grid-cols-3 lg:grid-cols-6">
          {barras.map((b) => (
            <div key={b.frente.id}>
              <div className="text-sm text-muted-foreground">{b.frente.nome.split(" /")[0]}</div>
              <div
                data-cresce
                className="my-2 flex h-2 gap-[3px]"
                role="img"
                aria-label={`${b.frente.nome}: ${b.fora} fora do prazo, ${b.perto} perto, ${b.total - b.fora - b.perto} em dia`}
              >
                <i className="block rounded-[3px] bg-state-crit-bar" style={{ flex: `${b.fora} 0 0` }} />
                <i className="block rounded-[3px] bg-brand" style={{ flex: `${b.perto} 0 0` }} />
                <i
                  className="block rounded-[3px] bg-line"
                  style={{ flex: `${b.total - b.fora - b.perto} 0 0` }}
                />
              </div>
              <Numero valor={b.fora} chave={`grade:fora:${b.frente.id}`} className="font-semibold" />{" "}
              <span className="text-sm text-muted-foreground">fora · {b.perto} perto</span>
            </div>
          ))}
        </div>
        {leitura ? (
          <p className="rounded-[12px] bg-panel-hi px-4 py-3 text-sm">
            <b className="font-medium">Leitura da semana:</b> {leitura}
          </p>
        ) : null}
      </section>

      <section data-entra className="overflow-x-auto rounded-[18px] bg-panel px-5 py-[18px]">
        <div
          className="flex flex-col gap-[7px]"
          style={{ minWidth: `${200 + frentes.length * 95}px` }}
        >
          <div className="grid items-center gap-1.5" style={colunas}>
            <div className="text-left text-xs text-muted-foreground">
              Cliente
            </div>
            {frentes.map((f) => (
              <div key={f.id} className="text-center text-xs text-muted-foreground">
                {f.nome.split(" /")[0]}
                <br />
                <span className="text-ink-3">{textoPrazoColuna(f)}</span>
              </div>
            ))}
          </div>
          {clientes.map((c) => (
            <div key={c.id} className="grid items-center gap-1.5" style={colunas}>
              <Link
                href={`/clientes/${c.id}`}
                className="link-texto truncate text-left font-medium"
              >
                {c.nome}
              </Link>
              {frentes.map((f) => {
                const s = celula.get(`${c.id}|${f.id}`)
                if (!s) {
                  return (
                    <div key={f.id} className="text-center text-xs text-line">
                      —
                    </div>
                  )
                }
                const texto = s.semHistorico
                  ? "sem histórico"
                  : s.dias === null
                    ? "nunca"
                    : textoCelula(s.dias)
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => router.push(`/clientes/${c.id}`)}
                    aria-label={`${c.nome}, ${f.nome}: ${s.dias === null ? texto : formatarDias(s.dias)}. Abrir a ficha.`}
                    className={cn(
                      "tnum min-h-[38px] rounded-[10px] px-1 py-2 text-center text-sm font-medium outline-none focus-visible:outline-2 focus-visible:outline-ring",
                      s.semHistorico ? CLASSE_ESTADO.em_dia : CLASSE_ESTADO[s.estado]
                    )}
                  >
                    {texto}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </section>

      <p data-entra className="legenda">
        Clique no nome ou em qualquer célula para abrir a ficha do cliente.
        {frentes.some((f) => f.id === "desenvolvimento")
          ? " Loja em criação: atenção com 30 dias sem retorno, crítico com 60, contrato bloqueia com 90."
          : ""}
      </p>

      <Dialog open={pautaAberta} onOpenChange={setPautaAberta}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[560px]">
          <PautaRmr
            texto={textoPautaRmr({ rotuloArea, clientes, alertas, resolvidos: resolvidos.length })}
            aoFechar={() => setPautaAberta(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}

function PautaRmr({ texto: inicial, aoFechar }: { texto: string; aoFechar: () => void }) {
  const [texto, setTexto] = useState(inicial)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5 pr-8">
        <DialogTitle className="text-xl">Pauta da RMR</DialogTitle>
        <DialogDescription>
          Clientes ordenados pela gravidade. Quem está em dia passa rápido, e sobra tempo para
          discutir e trocar ideias.
        </DialogDescription>
      </div>
      <Textarea
        aria-label="Pauta da RMR"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        className="min-h-80 w-full rounded-[12px] border border-line bg-panel px-3 py-2.5 text-base"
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
