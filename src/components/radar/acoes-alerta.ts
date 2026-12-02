"use client"

import { avisar } from "@/components/radar/aviso"
import type { AlertaRadar } from "@/lib/domain/alertas"
import { tituloSugerido } from "@/lib/domain/rotulos"
import type { Acao, Frente } from "@/lib/domain/types"
import { useRadarStore } from "@/lib/store"

/**
 * Ações que tiram um alerta da fila, com "Desfazer". Ficam fora dos
 * componentes porque o Radar, a ficha e o Check-up usam as mesmas.
 */

/** Ações aguardando o cliente no par (loja em criação ou aprovação). */
function aguardandoNoPar(acoes: readonly Acao[], clientId: string, frenteId: string) {
  return acoes.filter(
    (a) =>
      a.clientId === clientId &&
      a.frenteId === frenteId &&
      a.status === "aguardando_aprovacao"
  )
}

/** Conclui as peças aguardando e devolve o "desfazer" (reabre com a data original). */
async function concluirAguardando(lista: Acao[]): Promise<(() => void) | null> {
  const { atualizarStatusAcao } = useRadarStore.getState()
  const feitas: Acao[] = []
  for (const a of lista) {
    if (await atualizarStatusAcao(a.id, "concluida")) feitas.push(a)
  }
  if (feitas.length === 0) return null
  return () => {
    for (const a of feitas) {
      void atualizarStatusAcao(a.id, "aguardando_aprovacao", a.aguardandoDesde ?? a.data)
    }
  }
}

/**
 * "Registrar ação feita" / "Registrar ação hoje": a última ação da frente vira
 * hoje e o alerta sai da fila. Na loja em criação, registrar é dizer que o
 * cliente respondeu: as pendências aguardando são concluídas.
 */
export async function registrarAcaoHoje(
  clienteNome: string,
  clientId: string,
  frente: Frente,
  quem: string
): Promise<boolean> {
  const s = useRadarStore.getState()
  const cliente = s.clients.find((c) => c.id === clientId)
  const pendentes = aguardandoNoPar(s.acoes, clientId, frente.id)
  if (cliente?.tipo === "loja_em_criacao" && pendentes.length > 0) {
    const desfazer = await concluirAguardando(pendentes)
    if (!desfazer) return false
    avisar(`Retorno do cliente registrado para ${clienteNome}`, desfazer)
    return true
  }
  const nova = await s.registrarAcaoFeita({
    clientId,
    frenteId: frente.id,
    titulo: tituloSugerido(frente),
    responsavel: quem,
  })
  if (!nova) return false
  avisar(`Ação registrada para ${clienteNome}`, () => {
    void useRadarStore.getState().removerAcao(nova.id)
  })
  return true
}

/** "Cliente aprovou": conclui as peças aguardando do par. */
export async function registrarAprovacao(alerta: AlertaRadar): Promise<boolean> {
  if (!alerta.frenteId) return false
  const s = useRadarStore.getState()
  const desfazer = await concluirAguardando(
    aguardandoNoPar(s.acoes, alerta.clientId, alerta.frenteId)
  )
  if (!desfazer) return false
  avisar("Aprovação registrada", desfazer)
  return true
}

/** "Dispensar": o motivo é obrigatório e vai para o histórico do cliente. */
export async function dispensarAlerta(
  alerta: AlertaRadar,
  motivo: string,
  quem: string
): Promise<boolean> {
  const s = useRadarStore.getState()
  const d = await s.dispensar({
    alertaId: alerta.id,
    clientId: alerta.clientId,
    motivo,
    responsavel: quem,
  })
  if (!d) return false
  avisar("Alerta dispensado e registrado no histórico", () => {
    void useRadarStore.getState().removerDispensa(d.id)
  })
  return true
}

/** "Marcar como feito" (revisão de campanha): sai da fila, com "Desfazer". */
export async function concluirRevisao(revisaoId: string): Promise<boolean> {
  const s = useRadarStore.getState()
  if (!(await s.marcarRevisao(revisaoId, true))) return false
  avisar("Revisão marcada como feita", () => {
    void useRadarStore.getState().marcarRevisao(revisaoId, false)
  })
  return true
}
