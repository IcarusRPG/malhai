import { BonecoParado } from '../boneco/Boneco'
import { porId } from '../exercicios'
import type { BlocoHiit, ItemTreino } from '../treino/tipos'

export function descreverItem(i: ItemTreino) {
  const volume = i.segundos ? `${i.series} × ${i.segundos} s` : `${i.series} × ${i.repeticoes![0]} a ${i.repeticoes![1]}`
  return `${volume} · descanso ${i.descanso} s`
}

export function descreverHiit(h: BlocoHiit) {
  return `${h.rodadas} rodadas · ${h.esforco} s de esforço e ${h.descanso} s de descanso`
}

/** Linha de um exercício do plano, com imagem parada gerada pelo motor. */
export function ItemExercicio({ id, detalhe, link = true }: { id: string; detalhe: string; link?: boolean }) {
  const ex = porId(id)
  if (!ex) return null
  const conteudo = (
    <>
      <BonecoParado exercicio={ex} fracao={0.6} rotulo="" className="item-miniatura" />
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
