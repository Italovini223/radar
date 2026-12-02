import { getBanco } from "@/lib/server/banco-instancia"
import { executar, ok, validar } from "@/lib/server/http"
import { removerCampanha } from "@/lib/server/radar-db"
import { idRotaSchema } from "@/lib/server/schemas"

export const dynamic = "force-dynamic"

/** DELETE /api/radar/campanhas/[id]: remove a campanha e as revisões. */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  return executar(async () => {
    const id = validar(idRotaSchema, (await params).id)
    await removerCampanha(getBanco(), id)
    return ok({ id })
  })
}
