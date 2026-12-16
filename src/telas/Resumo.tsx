// Resumo do treino que acabou: tempo, séries feitas e cargas registradas.
import { navegar } from '../app/rota'
import { useDado } from '../app/useDado'
import { porId } from '../exercicios'
import { Botao, formatarDuracao, Pagina, Redirecionar } from '../ui/componentes'

export function Resumo() {
  const historico = useDado('historico') ?? []
  const r = historico[historico.length - 1]
  if (!r) return <Redirecionar para="semana" />
  const porExercicio = new Map<string, typeof r.feitas>()
  for (const f of r.feitas) porExercicio.set(f.exercicioId, [...(porExercicio.get(f.exercicioId) ?? []), f])
  return (
    <Pagina titulo="Resumo do treino" nav="semana" rodape>
      <section className="cartao destaque-conquista">
        <p className="conquista-titulo">{r.nomeDia} concluído!</p>
        <p>Mandou bem. Descanse e beba água.</p>
      </section>
      <section className="numeros">
        <div className="cartao"><span className="numero">{formatarDuracao(r.duracaoSeg)}</span><span className="texto-2">tempo</span></div>
        <div className="cartao"><span className="numero">{r.feitas.length}</span><span className="texto-2">séries feitas</span></div>
      </section>
      <section className="cartao">
        <h2>O que você fez</h2>
        <ul className="lista-resumo">
          {[...porExercicio].map(([id, series]) => (
            <li key={id}>
              <span className="item-nome">{porId(id)?.nome ?? id}</span>
              <span className="texto-2">
                {series.map((s) => [
                  s.repeticoes !== undefined ? `${s.repeticoes} rep.` : s.segundos !== undefined ? `${s.segundos} s` : '',
                  s.cargaKg ? `${s.cargaKg} kg` : '',
                ].filter(Boolean).join(' com ')).join(' · ')}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <Botao grande onClick={() => navegar('semana')}>Voltar para a semana</Botao>
    </Pagina>
  )
}
