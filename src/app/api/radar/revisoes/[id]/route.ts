import { getBanco } from "@/lib/server/banco-instancia"
import { executar, lerCorpo, ok, validar } from "@/lib/server/http"
import { marcarRevisao } from "@/lib/server/radar-db"
import { idRotaSchema, revisaoFeitaSchema } from "@/lib/server/schemas"

export const dynamic = "force-dynamic"

/** PATCH /api/radar/revisoes/[id]: marca ou desmarca a revisão como feita. */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  return executar(async () => {
    const id = validar(idRotaSchema, (await params).id)
    const { feita } = await lerCorpo(req, revisaoFeitaSchema)
    await marcarRevisao(getBanco(), id, feita)
    return ok({ id, feita })
  })
}
