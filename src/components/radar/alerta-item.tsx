"use client"

import Link from "next/link"

import { Button } from "@/components/ui/button"
import type { ModoDialogo } from "@/components/radar/dialogos-alerta"
import {
  ROTULO_CATEGORIA,
  type AlertaRadar,
  type CategoriaAlerta,
} from "@/lib/domain/alertas"
import { cn } from "@/lib/utils"

const ESTILO: Record<CategoriaAlerta, { cor: string; icone: string }> = {
  crit: { cor: "text-state-crit", icone: "▲" },
  late: { cor: "text-state-late", icone: "▲" },
  near: { cor: "text-state-warn", icone: "●" },
  ap: { cor: "text-muted-foreground", icone: "■" },
}

/** Nível do alerta: ícone + texto colorido (nunca só cor). */
export function RotuloCategoria({
  categoria,
  rotulo,
  className,
}: {
  categoria: CategoriaAlerta
  rotulo?: string
  className?: string
}) {
  const e = ESTILO[categoria]
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs", e.cor, className)}>
      <span aria-hidden className="text-[9px]">
        {e.icone}
      </span>
      {rotulo ?? ROTULO_CATEGORIA[categoria]}
    </span>
  )
}

/** Pílula com o nome do cliente: abre a ficha. */
export function BotaoCliente({ id, nome }: { id: string; nome: string }) {
  return (
    <Link href={`/clientes/${id}`} className="botao-cliente botao-cliente-sm">
      {nome}
    </Link>
  )
}

/**
 * Um alerta da fila: cliente, nível, título, motivo e quem responde, com a
 * ação principal e a secundária do tipo de alerta.
 */
export function AlertaItem({
  alerta,
  clienteNome,
  destaque,
  aoAbrir,
  aoConcluirRevisao,
}: {
  alerta: AlertaRadar
  clienteNome: string
  /** Primeiro alerta, se crítico: botão principal em vermelho. */
  destaque: boolean
  aoAbrir: (modo: ModoDialogo) => void
  aoConcluirRevisao?: () => void
}) {
  const principal =
    alerta.tipo === "aprovacao"
      ? { texto: "Cobrar cliente", acao: () => aoAbrir("cobrar") }
      : alerta.tipo === "campanha"
        ? { texto: "Marcar como feito", acao: () => aoConcluirRevisao?.() }
        : { texto: "Ver proposta", acao: () => aoAbrir("proposta") }

  return (
    <article
      data-flip-id={alerta.id}
      className="grid grid-cols-1 items-center gap-3.5 rounded-[18px] bg-panel px-5 py-4 md:grid-cols-[minmax(0,1fr)_auto]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <BotaoCliente id={alerta.clientId} nome={clienteNome} />
          <RotuloCategoria categoria={alerta.categoria} />
        </div>
        <h3 className="mt-1.5 text-base font-medium">{alerta.titulo}</h3>
        <p className="text-sm text-muted-foreground">{alerta.motivo}</p>
      </div>
      <div className="flex flex-col items-start gap-2 md:items-end md:text-right">
        <small className="text-xs text-muted-foreground">
          {alerta.responsavel} · {alerta.setor}
          {alerta.consultar ? ` · consultar: ${alerta.consultar}` : ""}
        </small>
        <div className="flex flex-wrap gap-1.5 md:justify-end">
          <Button variant={destaque ? "resolver" : "outline"} onClick={principal.acao}>
            {principal.texto}
          </Button>
          {alerta.tipo === "campanha" ? (
            <Button variant="ghost" asChild>
              <Link href="/campanhas">Ver campanha</Link>
            </Button>
          ) : (
            <Button variant="ghost" onClick={() => aoAbrir("dispensar")}>
              Dispensar
            </Button>
          )}
        </div>
      </div>
    </article>
  )
}
