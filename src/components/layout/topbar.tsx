"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useState } from "react"
import { ChevronRight, Settings } from "lucide-react"

import { RadarMark } from "@/components/brand/radar-mark"
import { Dica } from "@/components/ui/dica"
import { NAV_CONFIG, estaAtivo, secaoAtual } from "@/components/layout/nav-itens"
import { avisar } from "@/components/radar/aviso"
import {
  OPCOES_AREA,
  PERFIS,
  ROTULO_AREA,
  type AreaVisao,
} from "@/lib/domain/areas"
import { DATA_DEMONSTRACAO, MODO_DEMONSTRACAO } from "@/lib/domain/types"
import { useRadar } from "@/lib/hooks"
import { usePerfilStore, useVisao } from "@/lib/perfil"
import { useRadarStore } from "@/lib/store"
import { cn } from "@/lib/utils"

const SELECT =
  "h-9 rounded-full border-0 bg-pill pr-8 pl-3 text-sm text-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

/** "2026-11-13" -> "13/11/2026". */
function dataBr(iso: string) {
  const [a, m, d] = iso.split("-")
  return `${d}/${m}/${a}`
}

/**
 * Cabeçalho: marca e nome da seção (ou Grade > Cliente na ficha) à esquerda;
 * à direita, o selo da demonstração, a área, o "Ver como" (simula o perfil
 * que virá do Kalif), "Restaurar dados" e Configurações.
 */
export function Topbar() {
  const pathname = usePathname()
  const router = useRouter()
  const { clients, configuracao } = useRadar()
  const { perfil, area } = useVisao()
  const setPerfil = usePerfilStore((s) => s.setPerfil)
  const setAreaGestao = usePerfilStore((s) => s.setAreaGestao)
  const resetarDemo = useRadarStore((s) => s.resetarDemo)
  const [restaurando, setRestaurando] = useState(false)

  const [secao, id] = pathname.split("/").filter(Boolean)
  const naFicha = secao === "clientes" && !!id
  const nome = naFicha ? (clients.find((c) => c.id === id)?.nome ?? "Ficha") : ""
  const atual = secaoAtual(pathname)
  const emConfig = estaAtivo(pathname, NAV_CONFIG.href)
  const referencia = MODO_DEMONSTRACAO
    ? DATA_DEMONSTRACAO
    : configuracao.usarHojeReal
      ? null
      : configuracao.dataReferencia

  async function restaurar() {
    setRestaurando(true)
    const ok = await resetarDemo()
    setRestaurando(false)
    if (ok) avisar("Dados de demonstração restaurados")
  }

  return (
    <header className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center gap-x-3 gap-y-2 px-4 pt-4 sm:px-8 lg:px-10">
      <div className="flex min-w-0 items-center gap-3">
        <Dica texto="Ir para o Radar" lado="bottom">
          <Link
            href="/radar"
            aria-label="Weethub Radar, ir para o Radar"
            className="-m-1 rounded-full p-1 outline-none focus-visible:outline-2 focus-visible:outline-ring"
          >
            <RadarMark className="size-8" />
          </Link>
        </Dica>
        {naFicha ? (
          <nav aria-label="Você está em" className="min-w-0">
            <ol className="flex items-center gap-1.5 text-lg">
              <li>
                <Link href="/grade" className="text-muted-foreground hover:underline">
                  Grade
                </Link>
              </li>
              <li aria-hidden className="text-muted-foreground">
                <ChevronRight className="size-4" />
              </li>
              <li className="truncate text-foreground" aria-current="page">
                {nome}
              </li>
            </ol>
          </nav>
        ) : (
          <p className="truncate text-lg text-foreground">{atual?.label ?? "Radar"}</p>
        )}
      </div>

      <div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto sm:justify-end">
        <span className="inline-flex h-8 items-center gap-2 rounded-full bg-panel px-3 text-xs whitespace-nowrap text-muted-foreground">
          <i aria-hidden className="size-[7px] rounded-full bg-brand" />
          {referencia
            ? `Demonstração · referência fixa ${dataBr(referencia)}`
            : "Demonstração · data de hoje"}
        </span>

        {perfil.area ? (
          <span className="inline-flex h-8 items-center rounded-full bg-panel px-3 text-xs whitespace-nowrap">
            Área: {ROTULO_AREA[perfil.area]}
          </span>
        ) : (
          <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
            <span className="sr-only">Área</span>
            <select
              aria-label="Área"
              className={SELECT}
              value={area}
              onChange={(e) => setAreaGestao(e.target.value as AreaVisao)}
            >
              {OPCOES_AREA.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.rotulo}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
          Ver como
          <select
            className={SELECT}
            value={perfil.id}
            onChange={(e) => {
              setPerfil(e.target.value)
              // Na ficha, volta para o Radar (o cliente pode não ser da nova área).
              if (naFicha) router.push("/radar")
            }}
          >
            {PERFIS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.rotulo}
              </option>
            ))}
          </select>
        </label>

        <Dica
          texto="Volta clientes, ações, aprovações e alertas dispensados ao estado original da demonstração"
          lado="bottom"
        >
          <button
            type="button"
            onClick={restaurar}
            disabled={restaurando}
            className="h-9 rounded-full px-3 text-sm text-muted-foreground outline-none hover:bg-pill hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
          >
            {restaurando ? "Restaurando…" : "Restaurar dados"}
          </button>
        </Dica>

        <Dica texto={NAV_CONFIG.dica} lado="bottom">
          <Link
            href={NAV_CONFIG.href}
            aria-label={NAV_CONFIG.label}
            aria-current={emConfig ? "page" : undefined}
            className={cn(
              "grid size-9 place-items-center rounded-full outline-none transition-[background-color,filter] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              emConfig ? "bg-ink text-on-ink" : "bg-pill text-foreground hover:brightness-[.97]"
            )}
          >
            <Settings className="size-[17px]" strokeWidth={1.6} aria-hidden />
          </Link>
        </Dica>
      </div>
    </header>
  )
}
