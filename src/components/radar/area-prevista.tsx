/**
 * Marketplace: área prevista no Radar, ainda sem frentes, clientes nem
 * alertas. Qualquer tela nessa área mostra só este card.
 */
export function AreaPrevista() {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[1.875rem] leading-tight font-normal">Marketplace</h1>
        <p className="mt-1 text-base text-muted-foreground">
          Área prevista no Radar, com frentes a definir junto com o setor de marketplace.
        </p>
      </div>
      <section className="flex flex-col gap-3 rounded-[18px] bg-panel px-5 py-5">
        <h2 className="text-base">Etapas que podem virar frentes</h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {["Cadastro de produtos", "Criação de anúncios e Full", "Primeiras vendas"].map((t) => (
            <li key={t} className="rounded-[18px] bg-panel-hi px-5 py-4 text-base">
              {t}
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">
          Quando o setor definir as frentes e o prazo de cada uma, o Radar passa a acompanhar os
          clientes de marketplace da mesma forma que faz com marketing e desenvolvimento. Cada
          setor vê só a própria área.
        </p>
      </section>
    </div>
  )
}
