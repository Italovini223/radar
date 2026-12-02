import { redirect } from "next/navigation"

/** A aba Clientes saiu: a ficha abre pela Grade. */
export default function ClientesPage() {
  redirect("/grade")
}
