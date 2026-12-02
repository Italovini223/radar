"use client"

import { useMemo } from "react"
import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"

import {
  alertasDaArea,
  contarUrgentes,
  ehDoPerfil,
  type AlertaRadar,
} from "./domain/alertas"
import {
  PERFIL_PADRAO,
  areaEfetiva,
  perfilPorId,
  type AreaVisao,
  type PerfilEquipe,
} from "./domain/areas"
import { alertasDeCampanha } from "./domain/campanhas"
import { temMarketing } from "./domain/areas"
import { contextoDoSnapshot } from "./domain/rules"
import { useRadar } from "./hooks"

/**
 * "Ver como": simula o perfil que, na versão final, virá do login do Kalif.
 * Fica só no navegador (não vai para o banco). A Gestão escolhe a área; as
 * outras pessoas têm área fixa.
 */
interface PerfilState {
  perfilId: string
  /** Área escolhida pela Gestão (ignorada para quem tem área fixa). */
  areaGestao: AreaVisao
  /** "Só o que é meu" (padrão) x "Todos os setores". */
  soMeu: boolean
  setPerfil: (id: string) => void
  setAreaGestao: (a: AreaVisao) => void
  setSoMeu: (v: boolean) => void
}

export const usePerfilStore = create<PerfilState>()(
  persist(
    (set) => ({
      perfilId: PERFIL_PADRAO.id,
      areaGestao: "todas",
      soMeu: true,
      setPerfil: (id) => set({ perfilId: id, areaGestao: "todas" }),
      setAreaGestao: (a) => set({ areaGestao: a }),
      setSoMeu: (v) => set({ soMeu: v }),
    }),
    {
      name: "radar-ver-como",
      storage: createJSONStorage(() => localStorage),
      // Reidratado no AppShell, depois da montagem (evita diferença entre o
      // HTML do servidor e o do navegador).
      skipHydration: true,
    }
  )
)

export interface Visao {
  perfil: PerfilEquipe
  area: AreaVisao
  soMeu: boolean
}

export function useVisao(): Visao {
  const perfilId = usePerfilStore((s) => s.perfilId)
  const areaGestao = usePerfilStore((s) => s.areaGestao)
  const soMeu = usePerfilStore((s) => s.soMeu)
  return useMemo(() => {
    const perfil = perfilPorId(perfilId)
    return { perfil, area: areaEfetiva(perfil, areaGestao), soMeu }
  }, [perfilId, areaGestao, soMeu])
}

/**
 * Alertas da área atual (todos) e os da pessoa ("Só o que é meu"), já
 * ordenados por urgência, mais o número do selo da dock.
 */
export function useAlertas() {
  const r = useRadar()
  const visao = useVisao()
  const { ready, clients, frentes, acoes, dispensas, contratos, configuracao, hoje, campanhas, revisoes } = r
  return useMemo(() => {
    if (!ready) {
      return { todos: [] as AlertaRadar[], meus: [] as AlertaRadar[], urgentes: 0, ...visao }
    }
    const todos = alertasDaArea({
      clients,
      frentes,
      acoes,
      dispensas,
      hoje,
      ctx: contextoDoSnapshot({ contratos, configuracao }),
      area: visao.area,
      // Revisões de campanha vencidas ou do dia: só Marketing (e Todas).
      extras: temMarketing(visao.area) ? alertasDeCampanha(campanhas, revisoes, hoje) : [],
    })
    const meus = todos.filter((a) => ehDoPerfil(a, visao.perfil))
    return { todos, meus, urgentes: contarUrgentes(meus), ...visao }
  }, [ready, clients, frentes, acoes, dispensas, contratos, configuracao, hoje, visao, campanhas, revisoes])
}
