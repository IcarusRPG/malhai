// Semana: em que dia cai cada treino, o que já foi feito e o botão para o treino de hoje.
import { useState } from 'react'
import { navegar } from '../app/rota'
import { TEXTO_PERSONAL } from '../app/treinos'
import { useDado } from '../app/useDado'
import { versoesSugeridas } from '../app/versoes'
import { gravar, ler, registrarTreino, remover } from '../dados/armazenamento'
import { CATALOGO_REGRAS, porId } from '../exercicios'
import { montarPlano } from '../treino/regras'
import { NOMES_DIAS_CURTOS } from '../treino/config'
import { atividadesDaSemana, diaDaSemana, diaDoRegistro, forcaSeguida, inicioDaSemana, proximoDia, registrosDaSemana } from '../treino/semana'
import { diaPorId, novaSessao, registroCardio } from '../treino/sessao'
import { Botao, Confirmar, Pagina, Redirecionar } from '../ui/componentes'
import { IconeCheck } from '../ui/Icones'
import { ConteudoDia, tituloDia } from '../ui/ItemExercicio'
import { AvisoNovoPlano } from './PlanoTela'
import { itemDoCatalogo } from '../catalogo'
import type { DiaTreino, RegistroAtividade } from '../treino/tipos'

/** O que cada dia trabalha, para o aviso de força em dias seguidos. */
const padroesDoDia = (dia: DiaTreino) => new Set(dia.itens.map((i) => porId(i.exercicioId)?.padrao ?? 'outro'))

export function Semana() {
  const plano = useDado('plano')
  const perfil = useDado('perfil')
  const historico = useDado('historico') ?? []
  const sessao = useDado('sessao')
  const atividades = useDado('atividades') ?? []
  const [confirmar, setConfirmar] = useState<string | null>(null)
  if (!plano || !perfil) return <Redirecionar para="" />

  const hoje = new Date()
  const daSemana = registrosDaSemana(historico, hoje)
  const feitos = new Set(daSemana.map((r) => diaDoRegistro(r, plano)))
  const { id: proximoId, ehHoje, semanaCompleta } = proximoDia(plano, historico, hoje)
  const inicio = inicioDaSemana(hoje)
  const hojeIndice = diaDaSemana(hoje)
  const proximo = diaPorId(plano, proximoId)!
  const soMarcar = (id: string) => { const d = diaPorId(plano, id)!; return d.tipo !== 'forca' && !d.hiit && !d.itens.length }

  const iniciar = (dia: string) => {
    if (soMarcar(dia)) {
      registrarTreino(registroCardio(plano, dia, Date.now()))
      return
    }
    if (!sessao) gravar('sessao', novaSessao(plano, dia, Date.now(), versoesSugeridas(perfil, ler('progressao'))))
    navegar('execucao')
  }
  // Força em dias seguidos com os mesmos músculos: avisa, mas deixa seguir.
  const comecar = (dia: string) => (forcaSeguida(plano, historico, dia, hoje, padroesDoDia) ? setConfirmar(dia) : iniciar(dia))
  const rotuloAcao = (id: string) => (soMarcar(id) ? 'Marcar como feito' : `Fazer o ${diaPorId(plano, id)!.nome} agora`)

  return (
    <Pagina titulo={`Olá, ${perfil.nome.split(' ')[0]}`} nav="semana" rodape>
      <AvisoNovoPlano />
      <PerguntaPoliaMaquinas />
      <section className="cartao">
        <h2>Esta semana</h2>
        <ol className="tira-semana" aria-label="Dias desta semana">
          {NOMES_DIAS_CURTOS.map((nome, i) => {
            const data = new Date(inicio.getTime() + i * 86400000)
            const doPlano = plano.dias.find((d) => d.diaSemana === i)
            // O dia do plano fica marcado como feito, mesmo que tenha sido feito em outra data.
            const treinou = !!doPlano && feitos.has(doPlano.id)
            const marcado = doPlano ? (doPlano.tipo === 'forca' ? 'forca' : 'leve') : ''
            return (
              <li key={nome} className={`${i === hojeIndice ? 'hoje' : ''} ${treinou ? 'treinou' : ''} ${marcado}`}
                aria-label={`${nome}, dia ${data.getDate()}${doPlano ? `, ${doPlano.nome}` : ', descanso'}${treinou ? ', treinou' : ''}${i === hojeIndice ? ', hoje' : ''}`}>
                <span>{nome}</span>
                <span className="tira-num">{treinou ? <IconeCheck /> : data.getDate()}</span>
                <span className="tira-tipo" aria-hidden="true">{doPlano ? (doPlano.tipo === 'forca' ? 'Força' : 'Cardio') : ''}</span>
              </li>
            )
          })}
        </ol>
        <p className="texto-2">
          {plano.dias.filter((d) => feitos.has(d.id)).length} de {plano.dias.length} dias feitos{semanaCompleta ? '. Semana completa, parabéns!' : '.'}
        </p>
        <ResumoAtividades atividades={atividades} hoje={hoje} />
      </section>

      {sessao ? (
        <>
          <Botao grande onClick={() => navegar('execucao')}>Continuar treino</Botao>
          <p className="texto-2 centro">Você parou no {diaPorId(plano, sessao.diaId)?.nome ?? 'treino'}.</p>
        </>
      ) : (
        <>
          {!ehHoje && !semanaCompleta && (
            <p className="texto-2 centro">Hoje é dia de descanso no seu plano. Se quiser adiantar, o próximo é {tituloDia(proximo).toLowerCase()}.</p>
          )}
          {semanaCompleta && <p className="texto-2 centro">Você já fez todos os dias desta semana. Descansar também conta.</p>}
          {!semanaCompleta && (
            <Botao grande onClick={() => comecar(proximoId)}>
              {ehHoje ? (soMarcar(proximoId) ? 'Marcar o cardio como feito' : 'Começar treino de hoje') : rotuloAcao(proximoId)}
            </Botao>
          )}
          {ehHoje && <p className="texto-2 centro">Hoje: {proximo.nome}</p>}
        </>
      )}

      {plano.dias.map((dia) => (
        <details key={dia.id} className="cartao dia" open={!sessao && dia.id === proximoId && !semanaCompleta}>
          <summary>
            <span className="dia-nome">{tituloDia(dia)}</span>
            <span className="texto-2 fino">{dia.minutosEstimados} min</span>
            {feitos.has(dia.id) && <span className="selo-feito"><IconeCheck /> Feito</span>}
          </summary>
          <ConteudoDia dia={dia} />
          {!sessao && !feitos.has(dia.id) && (dia.id !== proximoId || semanaCompleta) && (
            <Botao variante="secundario" onClick={() => comecar(dia.id)}>{rotuloAcao(dia.id)}</Botao>
          )}
        </details>
      ))}

      {plano.cardio && <section className="cartao"><p>{plano.cardio}</p></section>}

      <section className="cartao">
        {plano.origem === 'personal'
          ? <p className="texto-2">{TEXTO_PERSONAL}</p>
          : <Botao variante="secundario" onClick={() => navegar('escolha')}>Mudar meu treino</Botao>}
      </section>

      <Confirmar
        aberta={confirmar !== null}
        titulo="Força dois dias seguidos"
        texto="Você treinou os mesmos músculos ontem. Pode seguir, mas o ideal é deixar um dia de descanso entre eles. Se preferir, faça hoje um cardio leve."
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
 * Perfis de academia feitos antes de polia e máquinas existirem no formulário: pergunta uma vez só.
 * O que a pessoa tiver entra no perfil. Um plano do Malhaí é refeito; um treino montado pela pessoa não muda.
 */
export function precisaPerguntarPoliaMaquinas(perfil: { local: string; equipamentos: string[] } | null, perguntas: Record<string, string> | null) {
  return !!perfil && perfil.local === 'academia' && !perguntas?.poliaMaquinas &&
    (!perfil.equipamentos.includes('polia') || !perfil.equipamentos.includes('maquina'))
}

type RespostaPM = 'os-dois' | 'polia' | 'maquinas' | 'nenhum'

function PerguntaPoliaMaquinas() {
  const perfil = useDado('perfil')
  const perguntas = useDado('perguntas')
  const sessao = useDado('sessao')
  const plano = useDado('plano')
  if (!perfil || sessao || !precisaPerguntarPoliaMaquinas(perfil, perguntas)) return null
  const responder = (r: RespostaPM) => {
    gravar('perguntas', { ...(perguntas ?? {}), poliaMaquinas: r })
    const novos = [...(r === 'os-dois' || r === 'polia' ? ['polia' as const] : []), ...(r === 'os-dois' || r === 'maquinas' ? ['maquina' as const] : [])]
    if (!novos.length) return
    const novo = { ...perfil, equipamentos: [...new Set([...perfil.equipamentos, ...novos])] }
    gravar('perfil', novo)
    if ((plano?.origem ?? 'malhai') !== 'malhai') {
      gravar('avisoNovoPlano', 'Pronto: guardamos o que a sua academia tem. O seu treino continua como você montou.')
      return
    }
    remover('sessao')
    gravar('plano', montarPlano(novo, CATALOGO_REGRAS, new Date(), { favoritos: ler('favoritos') ?? [] }))
    gravar('avisoNovoPlano', 'Pronto: incluímos o que a sua academia tem e refizemos o seu plano. Seu histórico continua salvo.')
  }
  return (
    <section className="cartao aviso" aria-live="polite">
      <p>Sua academia tem polia e máquinas? Assim o treino fica mais variado.</p>
      <div className="linha-2">
        <Botao onClick={() => responder('os-dois')}>Tem os dois</Botao>
        <Botao variante="secundario" onClick={() => responder('polia')}>Só polia</Botao>
        <Botao variante="secundario" onClick={() => responder('maquinas')}>Só máquinas</Botao>
        <Botao variante="secundario" onClick={() => responder('nenhum')}>Nenhum</Botao>
      </div>
    </section>
  )
}
