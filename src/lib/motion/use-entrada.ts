"use client"

import type { RefObject } from "react"

import { gsap, useGSAP } from "./gsap"
import { movimento } from "./movimento"
import { DUR, EASE } from "./tokens"

/**
 * Entrada de tela, uma vez por montagem:
 * - blocos `data-entra` dentro de `ref` sobem 8 px e aparecem em sequência
 *   (0,04 s entre eles);
 * - barras `data-cresce` crescem da esquerda (scaleX 0 → 1), logo depois
 *   dos blocos. Só transform, então a largura real da barra não muda.
 *
 * Com prefers-reduced-motion nada é animado: tudo aparece no estado final.
 */
export function useEntrada(ref: RefObject<HTMLElement | null>) {
  useGSAP(
    () =>
      movimento(() => {
        const blocos = ref.current?.querySelectorAll("[data-entra]")
        if (blocos?.length) {
          gsap.from(blocos, {
            autoAlpha: 0,
            y: 8,
            duration: DUR.lento,
            ease: EASE.saida,
            stagger: 0.04,
            clearProps: "opacity,visibility,transform",
          })
        }
        const barras = ref.current?.querySelectorAll("[data-cresce]")
        if (barras?.length) {
          gsap.from(barras, {
            scaleX: 0,
            transformOrigin: "left center",
            duration: DUR.contagem,
            ease: EASE.saida,
            delay: 0.15,
            stagger: 0.05,
            clearProps: "transform",
          })
        }
      }),
    { scope: ref }
  )
}
