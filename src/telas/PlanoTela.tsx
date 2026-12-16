// Montagem do treino: o plano gerado pelas regras e o motivo de ter ficado assim.
import { navegar } from '../app/rota'
import { useDado } from '../app/useDado'
import { ORIENTACAO_CARGA } from '../treino/regras'
import { Botao, Pagina, Redirecionar } from '../ui/componentes'
import { descreverHiit, descreverItem, ItemExercicio } from '../ui/ItemExercicio'

export function PlanoTela() {
  const plano = useDado('plano')
  const perfil = useDado('perfil')
  if (!plano || !perfil) return <Redirecionar para="" />
  return (
    <Pagina titulo="Seu treino está pronto" nav="semana" rodape>
      <section className="cartao destaque-conquista">
        <p className="conquista-titulo">Pronto, {perfil.nome.split(' ')[0]}!</p>
        <p>{plano.motivo}</p>
      </section>
      <section className="cartao">
        <h2>Como escolher o peso</h2>
        <p className="texto-2">{ORIENTACAO_CARGA} Se sentir dor, pare o exercício.</p>
      </section>
      {plano.avisoRepeticao && (
        <p className="aviso">A biblioteca ainda tem 10 exercícios, então alguns se repetem entre os dias. Ela vai crescer.</p>
      )}
      {plano.dias.map((dia) => (
        <section key={dia.nome} className="cartao">
          <h2>{dia.nome} <span className="texto-2 fino">· cerca de {dia.minutosEstimados} min</span></h2>
          <div className="lista-itens">
            {dia.itens.map((i) => <ItemExercicio key={i.exercicioId} id={i.exercicioId} detalhe={descreverItem(i)} />)}
            {dia.hiit && <ItemExercicio id={dia.hiit.exercicioId} detalhe={`HIIT: ${descreverHiit(dia.hiit)}`} />}
          </div>
        </section>
      ))}
      {plano.cardio && <section className="cartao"><p>{plano.cardio}</p></section>}
      <Botao grande onClick={() => navegar('semana')}>Ver minha semana</Botao>
    </Pagina>
  )
}
