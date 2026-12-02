import { getBanco } from "@/lib/server/banco-instancia"
import { executar, lerCorpo, ok } from "@/lib/server/http"
import { criarCampanha } from "@/lib/server/radar-db"
import { novaCampanhaSchema } from "@/lib/server/schemas"

export const dynamic = "force-dynamic"

/** POST /api/radar/campanhas: cria a campanha com as revisões. */
export async function POST(req: Request) {
  return executar(async () => {
    const { campanha, revisoes } = await lerCorpo(req, novaCampanhaSchema)
    return ok(await criarCampanha(getBanco(), campanha, revisoes), 201)
  })
}
