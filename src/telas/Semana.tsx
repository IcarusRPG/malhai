// Semana: em que dia cai cada treino, o que já foi feito e o botão para o treino de hoje.
import { useState } from 'react'
import { navegar } from '../app/rota'
import { useDado } from '../app/useDado'
import { versoesSugeridas } from '../app/versoes'
import { gravar, ler, registrarTreino } from '../dados/armazenamento'
import { NOMES_DIAS_CURTOS } from '../treino/config'
import { diaDaSemana, forcaSeguida, inicioDaSemana, proximoDia, registrosDaSemana } from '../treino/semana'
import { novaSessao, registroLeve } from '../treino/sessao'
import { Botao, Confirmar, Pagina, Redirecionar } from '../ui/componentes'
import { IconeCheck } from '../ui/Icones'
import { ConteudoDia, tituloDia } from '../ui/ItemExercicio'
import { AvisoNovoPlano } from './PlanoTela'

export function Semana() {
  const plano = useDado('plano')
  const perfil = useDado('perfil')
  const historico = useDado('historico') ?? []
  const sessao = useDado('sessao')
  const [confirmar, setConfirmar] = useState<number | null>(null)
  if (!plano || !perfil) return <Redirecionar para="" />

  const hoje = new Date()
  const daSemana = registrosDaSemana(historico, hoje)
  const feitos = new Set(daSemana.map((r) => r.diaIndice))
  const { indice, ehHoje, semanaCompleta } = proximoDia(plano, historico, hoje)
  const inicio = inicioDaSemana(hoje)
  const hojeIndice = diaDaSemana(hoje)
  const proximo = plano.dias[indice]
  const soMarcar = (i: number) => plano.dias[i].tipo === 'leve' && !plano.dias[i].hiit

  const iniciar = (dia: number) => {
    if (soMarcar(dia)) {
      registrarTreino(registroLeve(plano, dia, Date.now()))
      return
    }
    if (!sessao) gravar('sessao', novaSessao(plano, dia, Date.now(), versoesSugeridas(perfil, ler('progressao'))))
    navegar('execucao')
  }
  // Força em dias seguidos com os mesmos músculos: avisa, mas deixa seguir.
  const comecar = (dia: number) => (forcaSeguida(plano, historico, dia, hoje) ? setConfirmar(dia) : iniciar(dia))
  const rotuloAcao = (i: number) => (soMarcar(i) ? 'Marcar como feito' : `Fazer o ${plano.dias[i].nome} agora`)

  return (
    <Pagina titulo={`Olá, ${perfil.nome.split(' ')[0]}`} nav="semana" rodape>
      <AvisoNovoPlano />
      <section className="cartao">
        <h2>Esta semana</h2>
        <ol className="tira-semana" aria-label="Dias desta semana">
          {NOMES_DIAS_CURTOS.map((nome, i) => {
            const data = new Date(inicio.getTime() + i * 86400000)
            const doPlano = plano.dias.find((d) => d.diaSemana === i)
            // O dia do plano fica marcado como feito, mesmo que tenha sido feito em outra data.
            const treinou = !!doPlano && feitos.has(plano.dias.indexOf(doPlano))
            const marcado = doPlano ? (doPlano.tipo === 'forca' ? 'forca' : 'leve') : ''
            return (
              <li key={nome} className={`${i === hojeIndice ? 'hoje' : ''} ${treinou ? 'treinou' : ''} ${marcado}`}
                aria-label={`${nome}, dia ${data.getDate()}${doPlano ? `, ${doPlano.nome}` : ', descanso'}${treinou ? ', treinou' : ''}${i === hojeIndice ? ', hoje' : ''}`}>
                <span>{nome}</span>
                <span className="tira-num">{treinou ? <IconeCheck /> : data.getDate()}</span>
                <span className="tira-tipo" aria-hidden="true">{doPlano ? (doPlano.tipo === 'forca' ? 'Força' : 'Leve') : ''}</span>
              </li>
            )
          })}
        </ol>
        <p className="texto-2">
          {feitos.size} de {plano.dias.length} dias feitos{semanaCompleta ? '. Semana completa, parabéns!' : '.'}
        </p>
      </section>

      {sessao ? (
        <>
          <Botao grande onClick={() => navegar('execucao')}>Continuar treino</Botao>
          <p className="texto-2 centro">Você parou no {plano.dias[sessao.diaIndice]?.nome}.</p>
        </>
      ) : (
        <>
          {!ehHoje && !semanaCompleta && (
            <p className="texto-2 centro">Hoje é dia de descanso no seu plano. Se quiser adiantar, o próximo é {tituloDia(proximo).toLowerCase()}.</p>
          )}
          {semanaCompleta && <p className="texto-2 centro">Você já fez todos os dias desta semana. Descansar também conta.</p>}
          {!semanaCompleta && (
            <Botao grande onClick={() => comecar(indice)}>
              {ehHoje ? (soMarcar(indice) ? 'Marcar o dia leve como feito' : 'Começar treino de hoje') : rotuloAcao(indice)}
            </Botao>
          )}
          {ehHoje && <p className="texto-2 centro">Hoje: {proximo.nome}</p>}
        </>
      )}

      {plano.dias.map((dia, i) => (
        <details key={dia.diaSemana} className="cartao dia" open={!sessao && i === indice && !semanaCompleta}>
          <summary>
            <span className="dia-nome">{tituloDia(dia)}</span>
            <span className="texto-2 fino">{dia.minutosEstimados} min</span>
            {feitos.has(i) && <span className="selo-feito"><IconeCheck /> Feito</span>}
          </summary>
          <ConteudoDia dia={dia} />
          {!sessao && !feitos.has(i) && (i !== indice || semanaCompleta) && (
            <Botao variante="secundario" onClick={() => comecar(i)}>{rotuloAcao(i)}</Botao>
          )}
        </details>
      ))}

      {plano.cardio && <section className="cartao"><p>{plano.cardio}</p></section>}

      <Confirmar
        aberta={confirmar !== null}
        titulo="Força dois dias seguidos"
        texto="Você treinou os mesmos músculos ontem. Pode seguir, mas o ideal é deixar um dia de descanso entre eles. Se preferir, faça hoje um dia leve."
        confirmar="Treinar mesmo assim"
        aoConfirmar={() => { const d = confirmar!; setConfirmar(null); iniciar(d) }}
        aoFechar={() => setConfirmar(null)}
      />
    </Pagina>
  )
}
