// Página interna (#/progresso): como está cada item do catálogo — cadastro, animação, instruções e revisão.
import { useMemo, useState } from 'react'
import { CATALOGO } from '../catalogo'
import { instrucoesCompletas, temAnimacao, TODOS } from '../exercicios'
import { Pagina } from '../ui/componentes'

const ONDAS = ['1', '2', '3', '4', 'registro'] as const
const POR_ID = new Map(TODOS.map((e) => [e.id, e]))

function situacao(id: string, atividade: boolean) {
  const ex = POR_ID.get(id)
  return {
    animacao: atividade ? 'não precisa' : !ex ? '—' : ex.midia ? '3D' : temAnimacao(ex) ? 'boneco' : '—',
    instrucoes: atividade ? 'não precisa' : ex && instrucoesCompletas(ex) ? 'completas' : ex ? 'incompletas' : '—',
    revisao: atividade ? 'não precisa' : ex?.revisado ? 'revisado' : 'pendente',
  }
}

export function Progresso() {
  const [onda, setOnda] = useState<(typeof ONDAS)[number]>('1')
  const itens = useMemo(() => CATALOGO.filter((i) => String(i.onda) === onda), [onda])
  const conta = (o: string) => {
    const lista = CATALOGO.filter((i) => String(i.onda) === o)
    const prontos = lista.filter((i) => i.tipo === 'atividade' || (() => { const s = situacao(i.id, false); return s.animacao !== '—' && s.instrucoes === 'completas' })())
    return `${prontos.length}/${lista.length}`
  }
  return (
    <Pagina titulo="Progresso do catálogo" voltar="perfil" rodape>
      <p className="texto-2">Página interna. Um exercício só aparece no app com animação e instruções completas.</p>
      <div className="filtros" role="group" aria-label="Onda">
        {ONDAS.map((o) => (
          <button key={o} type="button" className="chip" aria-pressed={onda === o} onClick={() => setOnda(o)}>
            {o === 'registro' ? 'Atividades' : `Onda ${o}`} ({conta(o)})
          </button>
        ))}
      </div>
      <div className="tabela-rolagem">
        <table className="tabela-progresso">
          <thead><tr><th>Item</th><th>Cadastro</th><th>Animação</th><th>Instruções</th><th>Revisão</th></tr></thead>
          <tbody>
            {itens.map((i) => {
              const s = situacao(i.id, i.tipo === 'atividade')
              return (
                <tr key={i.id}>
                  <td>{i.nome}<br /><span className="texto-2 pequeno">{i.id}</span></td>
                  <td>ok</td>
                  <td className={s.animacao === '—' ? 'falta' : ''}>{s.animacao}</td>
                  <td className={s.instrucoes === 'completas' || s.instrucoes === 'não precisa' ? '' : 'falta'}>{s.instrucoes}</td>
                  <td>{s.revisao}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Pagina>
  )
}
