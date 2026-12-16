// Semana: os dias de treino, o que já foi feito e o botão para começar o treino de hoje.
import { navegar } from '../app/rota'
import { useDado } from '../app/useDado'
import { gravar } from '../dados/armazenamento'
import { inicioDaSemana, proximoDia, registrosDaSemana } from '../treino/semana'
import { novaSessao } from '../treino/sessao'
import { Botao, Pagina, Redirecionar } from '../ui/componentes'
import { IconeCheck } from '../ui/Icones'
import { descreverHiit, descreverItem, ItemExercicio } from '../ui/ItemExercicio'

const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

export function Semana() {
  const plano = useDado('plano')
  const perfil = useDado('perfil')
  const historico = useDado('historico') ?? []
  const sessao = useDado('sessao')
  if (!plano || !perfil) return <Redirecionar para="" />

  const hoje = new Date()
  const daSemana = registrosDaSemana(historico, hoje)
  const feitos = new Set(daSemana.map((r) => r.diaIndice))
  const { indice, semanaCompleta } = proximoDia(plano, historico, hoje)
  const inicio = inicioDaSemana(hoje)
  const hojeIndice = (hoje.getDay() + 6) % 7

  const comecar = (dia: number) => {
    if (!sessao) gravar('sessao', novaSessao(plano, dia, Date.now()))
    navegar('execucao')
  }

  return (
    <Pagina titulo={`Olá, ${perfil.nome.split(' ')[0]}`} nav="semana" rodape>
      <section className="cartao">
        <h2>Esta semana</h2>
        <ol className="tira-semana" aria-label="Dias desta semana">
          {DIAS.map((nome, i) => {
            const data = new Date(inicio.getTime() + i * 86400000)
            const treinou = daSemana.some((r) => new Date(r.data).toDateString() === data.toDateString())
            return (
              <li key={nome} className={`${i === hojeIndice ? 'hoje' : ''} ${treinou ? 'treinou' : ''}`}
                aria-label={`${nome}, dia ${data.getDate()}${treinou ? ', treinou' : ''}${i === hojeIndice ? ', hoje' : ''}`}>
                <span>{nome}</span>
                <span className="tira-num">{treinou ? <IconeCheck /> : data.getDate()}</span>
              </li>
            )
          })}
        </ol>
        <p className="texto-2">
          {feitos.size} de {plano.dias.length} treinos feitos{semanaCompleta ? '. Semana completa, parabéns!' : '.'}
        </p>
      </section>

      {sessao ? (
        <Botao grande onClick={() => navegar('execucao')}>Continuar treino</Botao>
      ) : (
        <Botao grande onClick={() => comecar(indice)}>Começar treino de hoje</Botao>
      )}
      <p className="texto-2 centro">
        {sessao ? `Você parou no ${plano.dias[sessao.diaIndice].nome}.` : `Hoje: ${plano.dias[indice].nome}`}
      </p>

      {plano.dias.map((dia, i) => (
        <details key={dia.nome} className="cartao dia" open={!sessao && i === indice}>
          <summary>
            <span className="dia-nome">{dia.nome}</span>
            <span className="texto-2 fino">{dia.minutosEstimados} min</span>
            {feitos.has(i) && <span className="selo-feito"><IconeCheck /> Feito</span>}
          </summary>
          <div className="lista-itens">
            {dia.itens.map((it) => <ItemExercicio key={it.exercicioId} id={it.exercicioId} detalhe={descreverItem(it)} />)}
            {dia.hiit && <ItemExercicio id={dia.hiit.exercicioId} detalhe={`HIIT: ${descreverHiit(dia.hiit)}`} />}
          </div>
          {!sessao && i !== indice && (
            <Botao variante="secundario" onClick={() => comecar(i)}>Fazer o {dia.nome} agora</Botao>
          )}
        </details>
      ))}

      {plano.cardio && <section className="cartao"><p>{plano.cardio}</p></section>}
    </Pagina>
  )
}
