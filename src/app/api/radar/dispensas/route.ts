import { getBanco } from "@/lib/server/banco-instancia"
import { executar, lerCorpo, ok } from "@/lib/server/http"
import { dispensar } from "@/lib/server/radar-db"
import { dispensaSchema } from "@/lib/server/schemas"

export const dynamic = "force-dynamic"

/** POST /api/radar/dispensas: dispensa um alerta com justificativa. */
export async function POST(req: Request) {
  return executar(async () => {
    const entrada = await lerCorpo(req, dispensaSchema)
    return ok(await dispensar(getBanco(), entrada), 201)
  })
}
