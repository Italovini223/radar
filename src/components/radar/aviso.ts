"use client"

import { toast } from "sonner"

/**
 * Aviso curto em pílula escura acima da dock, que some em 5 segundos. Com
 * `desfazer`, mostra o botão "Desfazer".
 */
export function avisar(mensagem: string, desfazer?: () => void) {
  toast(mensagem, {
    duration: 5000,
    action: desfazer ? { label: "Desfazer", onClick: desfazer } : undefined,
  })
}
