import type { AreaVisao } from "@/lib/domain/areas"
import { temMarketing } from "@/lib/domain/areas"

export interface NavItem {
  href: string
  label: string
  /** Dica (tooltip) que diz o que a tela mostra. */
  dica: string
}

/**
 * Telas principais, na ordem da dock (com o nome escrito em cada botão).
 * A aba Clientes saiu: a ficha abre pela Grade, pelo nome no alerta ou pela
 * aba Campanhas. Configurações fica no cabeçalho.
 */
export const NAV_PRINCIPAL: NavItem[] = [
  { href: "/radar", label: "Radar", dica: "Radar: o que fazer hoje, do mais urgente para o menos" },
  { href: "/grade", label: "Grade", dica: "Grade: a carteira frente por frente, para a RMR" },
  { href: "/campanhas", label: "Campanhas", dica: "Campanhas: revisões de antes, durante e depois de cada data" },
  { href: "/checkup", label: "Check-up", dica: "Check-up: registrar a última ação de cada frente" },
]

/** Liga a aba Campanhas (bloco P3). */
const CAMPANHAS_PRONTAS = false

/** A aba Campanhas só aparece para quem é do Marketing (e para a Gestão). */
export function navDaArea(area: AreaVisao): NavItem[] {
  return NAV_PRINCIPAL.filter(
    (i) => i.href !== "/campanhas" || (CAMPANHAS_PRONTAS && temMarketing(area))
  )
}

export const NAV_CONFIG: NavItem = {
  href: "/configuracoes",
  label: "Configurações",
  dica: "Configurações: prazos e limites",
}

export function estaAtivo(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** Nome da seção atual, para o título do cabeçalho. */
export function secaoAtual(pathname: string): NavItem | undefined {
  return [...NAV_PRINCIPAL, NAV_CONFIG].find((i) => estaAtivo(pathname, i.href))
}
