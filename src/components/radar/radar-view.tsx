"use client"

import { useMemo, useRef, useState } from "react"
import Link from "next/link"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"

import { AlertaItem } from "@/components/radar/alerta-item"
import { concluirRevisao } from "@/components/radar/acoes-alerta"
import { AreaPrevista } from "@/components/radar/area-prevista"
import { DialogoAlerta, type ModoDialogo } from "@/components/radar/dialogos-alerta"
import { ComDados } from "@/components/radar/page-states"
import { Button } from "@/components/ui/button"
import {
  ROTULO_CATEGORIA,
  type AlertaRadar,
  type CategoriaAlerta,
} from "@/lib/domain/alertas"
import { ROTULO_AREA, temMarketing } from "@/lib/domain/areas"
import { useRadar } from "@/lib/hooks"
import { Numero } from "@/lib/motion/numero"
import { useEntrada } from "@/lib/motion/use-entrada"
import { useFlipLista } from "@/lib/motion/use-flip-lista"
import { useAlertas, usePerfilStore } from "@/lib/perfil"
import { cn } from "@/lib/utils"

const LIMITE_LISTA = 5

const CONTADORES: Array<{ cat: CategoriaAlerta; icone: string; cor: string; rotulo: string }> = [
  { cat: "crit", icone: "▲", cor: "text-state-crit", rotulo: "Críticas" },
  { cat: "late", icone: "▲", cor: "text-state-late", rotulo: "Atrasadas" },
  { cat: "near", icone: "●", cor: "text-state-warn", rotulo: "Perto do prazo" },
  { cat: "ap", icone: "■", cor: "text-muted-foreground", rotulo: "Aguardando aprovação" },
]

/** "Quinta, 13 nov. 2026". */
function dataPorExtenso(d: Date) {
  const dia = format(d, "EEEE", { locale: ptBR }).replace("-feira", "")
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)}, ${format(d, "d MMM", { locale: ptBR })}. ${format(d, "yyyy")}`
}

export function RadarView() {
  return (
    <ComDados rows={5}>
      <ConteudoRadar />
    </ComDados>
  )
}

/**
 * Radar, "Para agir hoje": a fila de trabalho da pessoa, que se esvazia
 * conforme a equipe age. Contadores filtram a lista; só os 5 mais urgentes
 * aparecem até "Ver todos os alertas".
 */
function ConteudoRadar() {
  const { clients, hoje } = useRadar()
  const { todos, meus, area, soMeu, perfil } = useAlertas()
  const setSoMeu = usePerfilStore((s) => s.setSoMeu)
  // Filtros da tela: voltam ao padrão quando muda a pessoa ou a área.
  const chave = `${perfil.id}|${area}`
  const [estado, setEstado] = useState<{
    chave: string
    filtro: CategoriaAlerta | null
    tudo: boolean
  }>({ chave, filtro: null, tudo: false })
  const atual = estado.chave === chave ? estado : { chave, filtro: null, tudo: false }
  const { filtro, tudo } = atual
  const [aberto, setAberto] = useState<{ alerta: AlertaRadar; modo: ModoDialogo } | null>(null)

  const nomes = useMemo(() => new Map(clients.map((c) => [c.id, c.nome])), [clients])

  const base = soMeu ? meus : todos
  const lista = filtro ? base.filter((a) => a.categoria === filtro) : base
  const mostrados = tudo ? lista : lista.slice(0, LIMITE_LISTA)

  // Movimento: entrada da tela e lista que reorganiza (filtro, "Ver todos",
  // alerta resolvido). Os hooks ficam antes do retorno antecipado abaixo.
  const raiz = useRef<HTMLDivElement>(null)
  const filaRef = useRef<HTMLDivElement>(null)
  useEntrada(raiz)
  useFlipLista(filaRef, mostrados.map((a) => a.id).join("|"), { fantasmas: true })

  if (area === "mp") return <AreaPrevista />

  const contar = (c: CategoriaAlerta) => base.filter((a) => a.categoria === c)
  const revisoesPendentes = temMarketing(area) ? todos.filter((a) => a.tipo === "campanha").length : 0

  const alternarFiltro = (c: CategoriaAlerta) =>
    setEstado({ chave, filtro: filtro === c ? null : c, tudo: false })

  return (
    <div ref={raiz} className="flex flex-col gap-[18px]">
      <div data-entra className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[1.875rem] leading-tight font-normal">Para agir hoje</h1>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Área: {area === "todas" ? "todas" : ROTULO_AREA[area]}
          </p>
          <p className="mt-1 text-base text-muted-foreground" aria-live="polite">
            {dataPorExtenso(hoje)} · {mostrados.length} de {lista.length}{" "}
            {lista.length === 1 ? "alerta" : "alertas"}
            {filtro ? ` · filtro: ${ROTULO_CATEGORIA[filtro]}` : ""} · ordenados por urgência
          </p>
        </div>
        <div role="group" aria-label="Quais alertas mostrar" className="flex gap-1 rounded-full bg-pill p-1">
          {[
            { v: true, t: "Só o que é meu" },
            { v: false, t: "Todos os setores" },
          ].map((o) => (
            <button
              key={o.t}
              type="button"
              aria-pressed={soMeu === o.v}
              onClick={() => setSoMeu(o.v)}
              className={cn(
                "h-9 rounded-full px-3.5 text-sm outline-none focus-visible:outline-2 focus-visible:outline-ring",
                soMeu === o.v ? "bg-panel-hi font-medium text-foreground" : "text-muted-foreground"
              )}
            >
              {o.t}
            </button>
          ))}
        </div>
      </div>

      <div data-entra className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {CONTADORES.map((c) => {
          const itens = contar(c.cat)
          const clientes = new Set(itens.map((a) => a.clientId)).size
          const ligado = filtro === c.cat
          return (
            <button
              key={c.cat}
              type="button"
              aria-pressed={ligado}
              onClick={() => alternarFiltro(c.cat)}
              className={cn(
                "rounded-[18px] px-[18px] py-4 text-left outline-2 outline-transparent transition-[background-color,outline-color] focus-visible:outline-ring",
                ligado ? "bg-panel-hi outline-ink" : "bg-panel hover:bg-panel-hi"
              )}
            >
              <span className={cn("text-xs", c.cor)}>
                <span aria-hidden className="text-[9px]">
                  {c.icone}
                </span>{" "}
                {c.rotulo}
              </span>
              <Numero
                valor={itens.length}
                chave={`radar:${c.cat}`}
                className={cn(
                  "tnum mt-1 block text-[1.875rem] leading-tight font-normal",
                  c.cat === "crit" && "text-state-crit"
                )}
              />
              <span className="text-xs text-muted-foreground">
                em {clientes} {clientes === 1 ? "cliente" : "clientes"}
              </span>
            </button>
          )
        })}
      </div>

      {revisoesPendentes > 0 ? (
        <Link
          data-entra
          href="/campanhas"
          className="flex flex-wrap items-center justify-between gap-2.5 rounded-[18px] bg-state-warn-soft px-5 py-3.5 outline-none hover:brightness-[.98] focus-visible:outline-2 focus-visible:outline-ring"
        >
          <span>
            <b className="font-medium">Campanhas em andamento:</b> {revisoesPendentes}{" "}
            {revisoesPendentes === 1 ? "revisão para hoje ou atrasada" : "revisões para hoje ou atrasadas"}
          </span>
          <span>Ver campanhas →</span>
        </Link>
      ) : null}

      <div ref={filaRef} data-entra className="relative flex flex-col gap-2.5">
        {mostrados.length === 0 ? (
          <div className="rounded-[18px] bg-panel px-5 py-10 text-center text-muted-foreground">
            Nada pendente aqui. A fila está em dia.
          </div>
        ) : (
          mostrados.map((a, i) => (
            <AlertaItem
              key={a.id}
              alerta={a}
              clienteNome={nomes.get(a.clientId) ?? a.clientId}
              destaque={i === 0 && a.categoria === "crit"}
              aoAbrir={(modo) => setAberto({ alerta: a, modo })}
              aoConcluirRevisao={a.revisaoId ? () => void concluirRevisao(a.revisaoId!) : undefined}
            />
          ))
        )}
      </div>

      {lista.length > LIMITE_LISTA ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-muted-foreground">
            {tudo ? "Mostrando todos" : `Mais ${lista.length - LIMITE_LISTA} alertas`}
          </span>
          <Button variant="ghost" onClick={() => setEstado({ chave, filtro, tudo: !tudo })}>
            {tudo ? "Mostrar só os 5 primeiros" : "Ver todos os alertas"}
          </Button>
        </div>
      ) : null}

      {filtro ? (
        <Button
          variant="ghost"
          className="self-start"
          onClick={() => setEstado({ chave, filtro: null, tudo: false })}
        >
          Limpar filtro
        </Button>
      ) : null}

      <p data-entra className="legenda">
        Perto do prazo = a partir de 80% do prazo da frente. Crítica = mais de 2 vezes o prazo.
        Para ver a carteira inteira, abra a <Link href="/grade" className="link-texto">Grade</Link>.
      </p>

      <DialogoAlerta
        alerta={aberto?.alerta ?? null}
        modo={aberto?.modo ?? "proposta"}
        aoFechar={() => setAberto(null)}
      />
    </div>
  )
}
