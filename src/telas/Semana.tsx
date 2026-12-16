// Semana: em que dia cai cada treino, o que já foi feito e o botão para o treino de hoje.
import { useState } from 'react'
import { navegar } from '../app/rota'
import { useDado } from '../app/useDado'
import { versoesSugeridas } from '../app/versoes'
import { gravar, ler, registrarTreino, remover } from '../dados/armazenamento'
import { CATALOGO_REGRAS } from '../exercicios'
import { montarPlano } from '../treino/regras'
import { NOMES_DIAS_CURTOS } from '../treino/config'
import { atividadesDaSemana, diaDaSemana, forcaSeguida, inicioDaSemana, proximoDia, registrosDaSemana } from '../treino/semana'
import { novaSessao, registroLeve } from '../treino/sessao'
import { Botao, Confirmar, Pagina, Redirecionar } from '../ui/componentes'
import { IconeCheck } from '../ui/Icones'
import { ConteudoDia, tituloDia } from '../ui/ItemExercicio'
import { AvisoNovoPlano } from './PlanoTela'
import { itemDoCatalogo } from '../catalogo'
import type { RegistroAtividade } from '../treino/tipos'

export function Semana() {
  const plano = useDado('plano')
  const perfil = useDado('perfil')
  const historico = useDado('historico') ?? []
  const sessao = useDado('sessao')
  const atividades = useDado('atividades') ?? []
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
      <PerguntaPolia />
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
        <ResumoAtividades atividades={atividades} hoje={hoje} />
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

/** Atividades fora do plano registradas nesta semana, e o link para registrar outra. */
function ResumoAtividades({ atividades, hoje }: { atividades: RegistroAtividade[]; hoje: Date }) {
  const { lista, minutos } = atividadesDaSemana(atividades, hoje)
  const nomes = [...new Set(lista.map((a) => itemDoCatalogo(a.atividadeId)?.nome ?? a.atividadeId))]
  return (
    <p className="texto-2">
      {lista.length > 0 && <>Outras atividades: {nomes.join(', ').toLowerCase()} ({minutos} min). </>}
      <a href="#/atividade">Registrar atividade</a>
    </p>
  )
}

/**
 * Perfis de academia feitos antes da polia existir no formulário: pergunta uma vez só.
 * Se a pessoa disser que sim, a polia entra no perfil e o plano é refeito.
 */
export function precisaPerguntarPolia(perfil: { local: string; equipamentos: string[] } | null, perguntas: Record<string, string> | null) {
  return !!perfil && perfil.local === 'academia' && !perfil.equipamentos.includes('polia') && !perguntas?.polia
}

function PerguntaPolia() {
  const perfil = useDado('perfil')
  const perguntas = useDado('perguntas')
  const sessao = useDado('sessao')
  if (!perfil || sessao || !precisaPerguntarPolia(perfil, perguntas)) return null
  const responder = (tem: boolean) => {
    gravar('perguntas', { ...(perguntas ?? {}), polia: tem ? 'sim' : 'nao' })
    if (!tem) return
    const novo = { ...perfil, equipamentos: [...perfil.equipamentos, 'polia' as const] }
    gravar('perfil', novo)
    remover('sessao')
    gravar('plano', montarPlano(novo, CATALOGO_REGRAS))
    gravar('avisoNovoPlano', 'Pronto: incluímos a polia e refizemos o seu plano. Seu histórico continua salvo.')
  }
  return (
    <section className="cartao aviso" aria-live="polite">
      <p>Sua academia tem polia? Assim o treino fica mais variado.</p>
      <div className="linha-2">
        <Botao onClick={() => responder(true)}>Tem polia</Botao>
        <Botao variante="secundario" onClick={() => responder(false)}>Não tem</Botao>
      </div>
    </section>
  )
}
