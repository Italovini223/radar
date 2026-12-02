import { getBanco } from "@/lib/server/banco-instancia"
import { executar, ok, validar } from "@/lib/server/http"
import { removerDispensa } from "@/lib/server/radar-db"
import { idRotaSchema } from "@/lib/server/schemas"

export const dynamic = "force-dynamic"

/** DELETE /api/radar/dispensas/[id]: desfaz a dispensa (o alerta volta). */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  return executar(async () => {
    const id = validar(idRotaSchema, (await params).id)
    await removerDispensa(getBanco(), id)
    return ok({ id })
  })
}
