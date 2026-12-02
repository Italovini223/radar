"use client"

import { useEffect, type ReactNode } from "react"

import { Dock } from "@/components/layout/dock"
import { Topbar } from "@/components/layout/topbar"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { usePerfilStore } from "@/lib/perfil"
import { useRadarStore } from "@/lib/store"

export function AppShell({ children }: { children: ReactNode }) {
  const iniciar = useRadarStore((s) => s.iniciar)

  useEffect(() => {
    void iniciar()
    // "Ver como" fica salvo no navegador.
    void usePerfilStore.persist.rehydrate()
  }, [iniciar])

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex min-h-svh w-full flex-col bg-background">
        <Topbar />
        {/* pb-28: espaço para a dock flutuante não cobrir o fim da página. */}
        <main
          id="conteudo"
          className="mx-auto w-full max-w-[1320px] flex-1 px-4 pt-6 pb-32 sm:px-8 lg:px-10"
        >
          {children}
        </main>
        <Dock />
        <Toaster theme="light" position="bottom-center" offset={88} mobileOffset={84} />
      </div>
    </TooltipProvider>
  )
}
