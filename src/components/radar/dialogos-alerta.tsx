"use client"

import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import {
  dispensarAlerta,
  registrarAcaoHoje,
  registrarAprovacao,
} from "@/components/radar/acoes-alerta"
import { avisar } from "@/components/radar/aviso"
import { RotuloCategoria } from "@/components/radar/alerta-item"
import type { AlertaRadar } from "@/lib/domain/alertas"
import { SETORES_DA_AREA, infoFrente, type SetorEquipe } from "@/lib/domain/areas"
import { useRadar } from "@/lib/hooks"
import { useVisao } from "@/lib/perfil"
import { useRadarStore } from "@/lib/store"

export type ModoDialogo = "proposta" | "dispensar" | "cobrar"

const CAMPO =
  "w-full rounded-[12px] border border-line bg-panel px-3 py-2.5 text-base text-foreground outline-none focus-visible:outline-2 focus-visible:outline-ring"

export async function copiarTexto(texto: string) {
  try {
    await navigator.clipboard.writeText(texto)
    avisar("Texto copiado")
  } catch {
    avisar("Selecione o texto e copie com Ctrl+C")
  }
}

/** Janela de um alerta: "Ver proposta", "Dispensar" ou "Cobrar cliente". */
export function DialogoAlerta({
  alerta,
  modo,
  aoFechar,
}: {
  alerta: AlertaRadar | null
  modo: ModoDialogo
  aoFechar: () => void
}) {
  return (
    <Dialog open={!!alerta} onOpenChange={(aberto) => !aberto && aoFechar()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[560px]">
        {alerta && modo === "proposta" ? (
          <Proposta alerta={alerta} aoFechar={aoFechar} />
        ) : null}
        {alerta && modo === "dispensar" ? (
          <Dispensar alerta={alerta} aoFechar={aoFechar} />
        ) : null}
        {alerta && modo === "cobrar" ? (
          <Cobrar alerta={alerta} aoFechar={aoFechar} />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function useNomes(alerta: AlertaRadar) {
  const { clients, frentes } = useRadar()
  const cliente = clients.find((c) => c.id === alerta.clientId)
  const frente = frentes.find((f) => f.id === alerta.frenteId)
  return { clienteNome: cliente?.nome ?? alerta.clientId, frente }
}

function Proposta({ alerta, aoFechar }: { alerta: AlertaRadar; aoFechar: () => void }) {
  const { clienteNome, frente } = useNomes(alerta)
  const { perfil } = useVisao()
  const atribuirAlerta = useRadarStore((s) => s.atribuirAlerta)
  const info = frente ? infoFrente(frente) : null
  const [texto, setTexto] = useState(() => info?.rascunho(clienteNome) ?? "")
  const setores = info ? SETORES_DA_AREA[info.area] : []
  const [setor, setSetor] = useState<SetorEquipe>(alerta.setor)
  const [ocupado, setOcupado] = useState(false)
  if (!frente || !info) return null

  async function atribuir() {
    if (!frente) return
    setOcupado(true)
    const ok = await atribuirAlerta(
      alerta.id,
      frente.setor,
      `Alerta de ${frente.nome} atribuído a ${setor}`
    )
    setOcupado(false)
    if (!ok) return
    aoFechar()
    avisar(`Tarefa "Revisar alerta" criada para ${setor}`)
  }

  async function registrar() {
    if (!frente) return
    setOcupado(true)
    const ok = await registrarAcaoHoje(clienteNome, alerta.clientId, frente, perfil.nome)
    setOcupado(false)
    if (ok) aoFechar()
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5 pr-8">
        <DialogTitle className="text-xl">
          {clienteNome} · {frente.nome}
        </DialogTitle>
        <RotuloCategoria categoria={alerta.categoria} />
        <DialogDescription>
          {alerta.titulo}. {alerta.motivo}
        </DialogDescription>
      </div>

      <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
        Rascunho para o cliente (revise antes de enviar)
        <Textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          className={`${CAMPO} min-h-32`}
        />
      </label>
      <div>
        <Button variant="outline" onClick={() => void copiarTexto(texto)}>
          Copiar texto
        </Button>
      </div>

      {info.consultar ? (
        <p className="text-sm text-muted-foreground">
          Antes de propor, alinhar com {info.consultar} (tráfego): o que saturou, formatos e
          quantidades.
        </p>
      ) : null}

      <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
        Interno · setor responsável
        <select
          className={CAMPO}
          value={setor}
          onChange={(e) => setSetor(e.target.value as SetorEquipe)}
        >
          {setores.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>

      <div className="flex flex-wrap gap-2">
        {alerta.tipo === "parada" ? (
          <Button variant="default" disabled={ocupado} onClick={() => void atribuir()}>
            Atribuir ao setor
          </Button>
        ) : null}
        <Button variant="resolver" disabled={ocupado} onClick={() => void registrar()}>
          Registrar ação feita
        </Button>
        <Button variant="ghost" onClick={aoFechar}>
          Fechar
        </Button>
      </div>
      <p className="legenda">
        Nenhuma proposta é enviada automaticamente. O texto não cita há quantos dias a frente
        está parada.
      </p>
    </div>
  )
}

function Dispensar({ alerta, aoFechar }: { alerta: AlertaRadar; aoFechar: () => void }) {
  const { clienteNome } = useNomes(alerta)
  const { perfil } = useVisao()
  const [motivo, setMotivo] = useState("")
  const [erro, setErro] = useState(false)
  const [ocupado, setOcupado] = useState(false)

  async function confirmar() {
    if (!motivo.trim()) {
      setErro(true)
      return
    }
    setOcupado(true)
    const ok = await dispensarAlerta(alerta, motivo.trim(), perfil.nome)
    setOcupado(false)
    if (ok) aoFechar()
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        void confirmar()
      }}
    >
      <div className="flex flex-col gap-1.5 pr-8">
        <DialogTitle className="text-xl">Dispensar alerta</DialogTitle>
        <DialogDescription>
          {clienteNome} · {alerta.titulo}
        </DialogDescription>
      </div>
      <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
        Por que este alerta não faz sentido agora? (obrigatório)
        <Textarea
          autoFocus
          value={motivo}
          aria-invalid={erro || undefined}
          onChange={(e) => {
            setMotivo(e.target.value)
            if (e.target.value.trim()) setErro(false)
          }}
          placeholder="Ex.: cliente pausou investimento em Google Ads até janeiro"
          className={`${CAMPO} min-h-28 ${erro ? "border-state-crit-bar" : ""}`}
        />
        {erro ? (
          <span className="text-state-crit">Escreva o motivo para dispensar.</span>
        ) : null}
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="default" disabled={ocupado}>
          Dispensar
        </Button>
        <Button type="button" variant="ghost" onClick={aoFechar}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}

function Cobrar({ alerta, aoFechar }: { alerta: AlertaRadar; aoFechar: () => void }) {
  const { clienteNome } = useNomes(alerta)
  const item = alerta.acao?.titulo ?? "material"
  const [texto, setTexto] = useState(
    `Olá! O ${item.charAt(0).toLowerCase()}${item.slice(1)} está pronto e aguardando sua aprovação. Se aprovar até sexta, conseguimos publicar ainda nesta semana.`
  )
  const [ocupado, setOcupado] = useState(false)

  async function aprovou() {
    setOcupado(true)
    const ok = await registrarAprovacao(alerta)
    setOcupado(false)
    if (ok) aoFechar()
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5 pr-8">
        <DialogTitle className="text-xl">{clienteNome} · aguardando aprovação</DialogTitle>
        <DialogDescription>
          {item} enviado há {alerta.dias} {alerta.dias === 1 ? "dia" : "dias"}.
        </DialogDescription>
      </div>
      <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
        Mensagem para o cliente
        <Textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          className={`${CAMPO} min-h-28`}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => void copiarTexto(texto)}>
          Copiar texto
        </Button>
        <Button variant="default" disabled={ocupado} onClick={() => void aprovou()}>
          Cliente aprovou
        </Button>
        <Button variant="ghost" onClick={aoFechar}>
          Fechar
        </Button>
      </div>
    </div>
  )
}
