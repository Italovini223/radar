"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { Dica } from "@/components/ui/dica"
import { estaAtivo, navDaArea } from "@/components/layout/nav-itens"
import { Numero } from "@/lib/motion/numero"
import { useAlertas } from "@/lib/perfil"
import { cn } from "@/lib/utils"

/**
 * Navegação em barra flutuante embaixo da tela, com o nome escrito em cada
 * botão: Radar · Grade · Campanhas · Check-up. O Radar mostra um selo com o
 * número de alertas críticos e atrasados da pessoa. A ficha do cliente
 * (`/clientes/[id]`) acende a Grade, que é por onde ela é aberta.
 */
export function Dock() {
  const pathname = usePathname()
  const { urgentes, area } = useAlertas()
  const itens = navDaArea(area)

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-3 sm:bottom-5">
      <nav
        aria-label="Principal"
        className="pointer-events-auto rounded-full bg-panel-hi p-1.5 shadow-dock"
      >
        <ul className="flex items-center gap-1">
          {itens.map((item) => {
            const ativo =
              estaAtivo(pathname, item.href) ||
              (item.href === "/grade" && pathname.startsWith("/clientes/"))
            const selo = item.href === "/radar" && urgentes > 0 ? urgentes : undefined
            return (
              <li key={item.href}>
                <Dica texto={selo ? `${item.dica} · ${selo} críticos ou atrasados` : item.dica}>
                  <Link
                    href={item.href}
                    aria-current={ativo ? "page" : undefined}
                    aria-label={
                      selo
                        ? `${item.label} (${selo} ${selo === 1 ? "alerta crítico ou atrasado" : "alertas críticos ou atrasados"})`
                        : undefined
                    }
                    className={cn(
                      "relative inline-flex h-11 items-center rounded-full px-3 text-sm outline-none transition-[background-color,color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-4",
                      ativo
                        ? "bg-ink font-medium text-on-ink"
                        : "text-muted-foreground hover:bg-pill hover:text-foreground"
                    )}
                  >
                    {item.label}
                    {selo ? (
                      <span
                        aria-hidden
                        className="tnum absolute top-0.5 right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-state-crit-bar px-1 text-[0.625rem] leading-none font-medium text-ink"
                      >
                        <Numero valor={selo} chave="dock:urgentes" />
                      </span>
                    ) : null}
                  </Link>
                </Dica>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
