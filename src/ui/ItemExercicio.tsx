import { Miniatura } from './Midia'
import { porId } from '../exercicios'
import { NOMES_DIAS } from '../treino/config'
import type { BlocoHiit, DiaTreino, ItemTreino } from '../treino/tipos'

export function descreverItem(i: ItemTreino) {
  const volume = i.segundos ? `${i.series} × ${i.segundos} s` : `${i.series} × ${i.repeticoes![0]} a ${i.repeticoes![1]}`
  return `${volume}${i.pesoDoCorpo ? ' (peso do corpo)' : ''} · descanso ${i.descanso} s`
}

export function descreverHiit(h: BlocoHiit) {
  return `${h.rodadas} rodadas · ${h.esforco} s de esforço e ${h.descanso} s de descanso`
}

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

/** "Segunda · Superior A" */
export const tituloDia = (d: DiaTreino) => `${maiuscula(NOMES_DIAS[d.diaSemana])} · ${d.nome}`

/** Linha de um exercício do plano, com imagem parada gerada pelo motor. */
export function ItemExercicio({ id, detalhe, link = true }: { id: string; detalhe: string; link?: boolean }) {
  const ex = porId(id)
  if (!ex) return null
  const conteudo = (
    <>
      <Miniatura exercicio={ex} className="item-miniatura" />
      <span className="item-texto">
        <span className="item-nome">{ex.nome}</span>
        <span className="item-detalhe">{detalhe}</span>
      </span>
    </>
  )
  return link
    ? <a className="item-exercicio" href={`#/biblioteca/${ex.id}`}>{conteudo}</a>
    : <div className="item-exercicio">{conteudo}</div>
}

/** O que tem num dia: aquecimento, exercícios, HIIT e, nos dias leves, a atividade sugerida. */
export function ConteudoDia({ dia }: { dia: DiaTreino }) {
  return (
    <>
      {dia.aquecimento > 0 && <p className="texto-2 pequeno linha-aquecimento">Começa com {dia.aquecimento} minutos de aquecimento leve.</p>}
      {dia.atividade && <p className="texto-2">{dia.atividade}</p>}
      {(dia.itens.length > 0 || dia.hiit) && (
        <div className="lista-itens">
          {dia.itens.map((i) => <ItemExercicio key={i.exercicioId} id={i.exercicioId} detalhe={descreverItem(i)} />)}
          {dia.hiit && <ItemExercicio id={dia.hiit.exercicioId} detalhe={`HIIT: ${descreverHiit(dia.hiit)}`} />}
        </div>
      )}
      {dia.caminhadaOpcional && (
        <p className="texto-2 pequeno">No fim, se quiser: caminhada leve de {dia.caminhadaOpcional} minutos. É opcional.</p>
      )}
    </>
  )
}
