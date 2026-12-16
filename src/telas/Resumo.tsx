// Resumo do treino que acabou: tempo, séries feitas, cargas e como foram os exercícios com versões.
import { navegar } from '../app/rota'
import { useDado } from '../app/useDado'
import { gravar, ler } from '../dados/armazenamento'
import { EXERCICIOS, porId } from '../exercicios'
import { exerciciosPermitidos, sugerirVersao } from '../treino/regras'
import type { Sensacao } from '../treino/tipos'
import { Botao, formatarDuracao, Pagina, Redirecionar } from '../ui/componentes'

const SENSACOES: { valor: Sensacao; rotulo: string }[] = [
  { valor: 'facil', rotulo: 'Fácil' },
  { valor: 'adequado', rotulo: 'Adequado' },
  { valor: 'dificil', rotulo: 'Difícil' },
]

export function Resumo() {
  const historico = useDado('historico') ?? []
  const perfil = useDado('perfil')
  const progressao = useDado('progressao') ?? {}
  const r = historico[historico.length - 1]
  if (!r) return <Redirecionar para="semana" />
  const porExercicio = new Map<string, typeof r.feitas>()
  for (const f of r.feitas) porExercicio.set(f.exercicioId, [...(porExercicio.get(f.exercicioId) ?? []), f])
  const comVersoes = [...porExercicio.keys()].map(porId).filter((e) => e?.progressao)
  const disponiveis = perfil ? exerciciosPermitidos(perfil, EXERCICIOS) : EXERCICIOS

  const responder = (id: string, sensacao: Sensacao) => {
    const ex = porId(id)!
    const { exercicio } = sugerirVersao(ex, sensacao, disponiveis)
    gravar('progressao', { ...(ler('progressao') ?? {}), [ex.progressao!.familia]: { exercicioId: exercicio.id, sensacao, data: r.data } })
  }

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
      {(porExercicio.size > 0 || r.hiit) && (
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
            {r.hiit && <li><span className="item-nome">HIIT</span><span className="texto-2">concluído</span></li>}
          </ul>
        </section>
      )}
      {comVersoes.map((ex) => {
        const resposta = progressao[ex!.progressao!.familia]
        const respondido = resposta?.data === r.data ? resposta : undefined
        return (
          <section key={ex!.id} className="cartao" aria-labelledby={`como-${ex!.id}`}>
            <h2 id={`como-${ex!.id}`}>Como foi a {ex!.nome.toLowerCase()}?</h2>
            <div className="linha-botoes tres" role="group" aria-label={`Como foi a ${ex!.nome.toLowerCase()}`}>
              {SENSACOES.map((s) => (
                <Botao key={s.valor} variante={respondido?.sensacao === s.valor ? 'principal' : 'secundario'}
                  aria-pressed={respondido?.sensacao === s.valor} onClick={() => responder(ex!.id, s.valor)}>
                  {s.rotulo}
                </Botao>
              ))}
            </div>
            {respondido && <p className="texto-2" role="status">{sugerirVersao(ex!, respondido.sensacao, disponiveis).texto}</p>}
          </section>
        )
      })}
      <Botao grande onClick={() => navegar('semana')}>Voltar para a semana</Botao>
    </Pagina>
  )
}
