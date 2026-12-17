// Execução do treino: boneco no topo, série, repetições, carga, descanso e cronômetro.
// O estado é salvo a cada toque; recarregar a página continua de onde parou.
import { useEffect, useState } from 'react'
import { AnimacaoExercicio } from '../ui/Midia'
import { finalizarSessao } from '../app/acoes'
import { navegar } from '../app/rota'
import { falar, prepararSom, textoAtraso } from '../app/som'
import { useTimerSonoro } from '../app/useTimer'
import { useAgora, useDado, useTelaAcesa } from '../app/useDado'
import { gravar, ultimaCarga, ultimoValor } from '../dados/armazenamento'
import { EXERCICIOS, porId } from '../exercicios'
import { AQUECIMENTO } from '../treino/config'
import { alternativasPara, ORIENTACAO_CARGA, ORIENTACAO_PESO_DO_CORPO } from '../treino/regras'
import { campoDeCarga } from '../treino/carga'
import { concluirSerie, diaPorId, emDupla, indiceDaVez, itemDaVez, sessaoTerminou, trocarExercicio } from '../treino/sessao'
import type { Perfil, Plano, Sessao } from '../treino/tipos'
import { Botao, Confirmar, Contador, Folha, formatarTempo, Opcoes, Pagina, Redirecionar } from '../ui/componentes'
import { IconeLista, IconeTrocar } from '../ui/Icones'
import { Instrucoes } from '../ui/Instrucoes'
import { descreverHiit } from '../ui/ItemExercicio'

export function Execucao() {
  const sessao = useDado('sessao')
  const plano = useDado('plano')
  const perfil = useDado('perfil')
  if (!sessao || !plano || !perfil) return <Redirecionar para="semana" />
  return <ExecucaoAtiva sessao={sessao} plano={plano} perfil={perfil} />
}

function ExecucaoAtiva({ sessao, plano, perfil }: { sessao: Sessao; plano: Plano; perfil: Perfil }) {
  useTelaAcesa(true)
  const agora = useAgora(true)
  // O dia pode ter sido apagado ou mudado no montador depois de a sessão começar: a sessão guarda os próprios itens.
  const dia = diaPorId(plano, sessao.diaId) ?? { id: sessao.diaId, nome: 'Treino', tipo: 'forca' as const, foco: 'livre' as const, diaSemana: 0, itens: sessao.itens, aquecimento: 0, minutosEstimados: 0 }
  const terminou = sessaoTerminou(sessao)
  const salvar = (s: Sessao) => gravar('sessao', s)
  const [encerrar, setEncerrar] = useState(false)
  // Instruções por cima do treino: o relógio continua e a série não muda.
  const [comoFazer, setComoFazer] = useState(false)

  // Contagem 3, 2, 1 e fim do descanso, do aquecimento e da série por tempo, pelo relógio do aparelho.
  // Ao voltar para o app depois do fim, o som de fim toca uma vez e a tela diz há quanto tempo acabou.
  const daVez = sessaoTerminou(sessao) ? undefined : itemDaVez(sessao)
  useTimerSonoro(sessao.descansoAte, 0, agora, () => {
    const ex = daVez && porId(daVez.exercicioId)
    if (ex) falar(`Descanso acabou. ${ex.nome}, série ${sessao.serieAtual}.`)
    salvar({ ...sessao, descansoAte: undefined, fimTimer: { tipo: 'descanso', em: sessao.descansoAte!, visto: Date.now() } })
  })
  useTimerSonoro(sessao.aquecimentoAte, 0, agora, () => {
    salvar({ ...sessao, aquecimento: 'feito', aquecimentoAte: undefined, fimTimer: { tipo: 'aquecimento', em: sessao.aquecimentoAte!, visto: Date.now() } })
  })
  useTimerSonoro(sessao.cronometroAte, (daVez?.segundos ?? 0) * 1000, agora, () => {
    const proxima = concluirSerie(sessao, { segundos: daVez?.segundos }, Date.now())
    salvar({ ...proxima, fimTimer: { tipo: 'serie', em: sessao.cronometroAte!, visto: Date.now() } })
  })

  const aquecendo = sessao.aquecimento === 'pendente'
  // Sem HIIT, o treino acaba na última série.
  useEffect(() => {
    if (terminou && !aquecendo && !dia.hiit) finalizarSessao()
  }, [terminou, aquecendo, dia.hiit])

  const cabecalho = (
    <button type="button" className="botao-texto-pequeno" onClick={() => setEncerrar(true)}>Encerrar</button>
  )
  const confirmarEncerrar = (
    <Confirmar
      aberta={encerrar}
      titulo="Encerrar o treino?"
      texto={sessao.feitas.length ? 'As séries que você já fez ficam salvas no histórico.' : 'Nenhuma série foi registrada ainda.'}
      confirmar="Encerrar treino"
      aoConfirmar={() => { setEncerrar(false); finalizarSessao() }}
      aoFechar={() => setEncerrar(false)}
    />
  )

  if (aquecendo) {
    const restante = sessao.aquecimentoAte !== undefined ? (sessao.aquecimentoAte - agora) / 1000 : (dia.aquecimento ?? 5) * 60
    return (
      <Pagina titulo={dia.nome} voltar="semana" acao={cabecalho} rodape>
        <section className="cartao" aria-labelledby="titulo-aquecimento">
          <h2 id="titulo-aquecimento">Aquecimento</h2>
          <p className="texto-2">Movimentos leves, no seu ritmo, para preparar o corpo.</p>
          <ol className="passos">{AQUECIMENTO.map((p) => <li key={p}>{p}</li>)}</ol>
          <p className="relogio" role="timer" aria-live="off">{formatarTempo(restante)}</p>
        </section>
        <div className="pilha">
          {sessao.aquecimentoAte === undefined ? (
            <Botao grande className="botao-execucao" onClick={() => { prepararSom(); salvar({ ...sessao, aquecimentoAte: Date.now() + restante * 1000 }) }}>
              Começar aquecimento
            </Botao>
          ) : (
            <Botao grande className="botao-execucao" onClick={() => salvar({ ...sessao, aquecimento: 'feito', aquecimentoAte: undefined })}>
              Terminei o aquecimento
            </Botao>
          )}
          <Botao variante="secundario" onClick={() => salvar({ ...sessao, aquecimento: 'feito', aquecimentoAte: undefined })}>Pular aquecimento</Botao>
        </div>
        {confirmarEncerrar}
      </Pagina>
    )
  }

  if (terminou) {
    if (!dia.hiit) return null
    const soHiit = sessao.itens.length === 0
    return (
      <Pagina titulo={dia.nome} voltar="semana" acao={cabecalho} rodape>
        <section className="cartao destaque-conquista">
          <p className="conquista-titulo">{soHiit ? 'Hora do HIIT' : 'Séries concluídas!'}</p>
          <p>{soHiit ? 'Hoje o treino é só o HIIT' : 'Para fechar, falta o HIIT'}: {descreverHiit(dia.hiit)}.</p>
        </section>
        <div className="pilha">
          <Botao grande className="botao-execucao" onClick={() => { prepararSom(); navegar('hiit/treino') }}>Começar HIIT</Botao>
          <Botao variante="secundario" onClick={finalizarSessao}>{soHiit ? 'Hoje não vou fazer' : 'Terminar sem o HIIT'}</Botao>
        </div>
        {confirmarEncerrar}
      </Pagina>
    )
  }

  const item = itemDaVez(sessao)
  const ex = porId(item.exercicioId)!
  const emDescanso = sessao.descansoAte !== undefined && agora < sessao.descansoAte
  const dupla = emDupla(sessao)

  return (
    <Pagina titulo={dia.nome} voltar="semana" acao={cabecalho} rodape>
      <div className="execucao">
        <AnimacaoExercicio key={ex.id} exercicio={ex} destacar={false} />
        <p className="texto-2 progresso-exercicio">
          Exercício {indiceDaVez(sessao) + 1} de {sessao.itens.length}
          {dupla && <> · Bi-set com {porId(sessao.itens[sessao.itemAtual + ((sessao.vezNaDupla ?? 0) ? 0 : 1)].exercicioId)?.nome}</>}
        </p>
        {!emDescanso && <FimTimer sessao={sessao} agora={agora} />}
        {emDescanso
          ? <Descanso sessao={sessao} agora={agora} salvar={salvar} abrirComoFazer={() => setComoFazer(true)} />
          : <Serie key={`${ex.id}-${sessao.serieAtual}`} sessao={sessao} agora={agora} salvar={salvar} perfil={perfil}
              abrirComoFazer={() => setComoFazer(true)} />}
      </div>
      <Folha aberta={comoFazer} titulo="Instruções" aoFechar={() => setComoFazer(false)}>
        <Instrucoes ex={ex} soTexto />
      </Folha>
      {confirmarEncerrar}
    </Pagina>
  )
}

const formatarKg = (n: number) => String(n).replace('.', ',')

/** Um timer acabou: número grande, cor de destaque e o que vem agora. Some sozinho depois de alguns segundos. */
function FimTimer({ sessao, agora }: { sessao: Sessao; agora: number }) {
  const f = sessao.fimTimer
  if (!f || agora - (f.visto ?? f.em) > 8000 || sessaoTerminou(sessao)) return null
  const item = itemDaVez(sessao)
  const ex = porId(item.exercicioId)!
  const oque = { descanso: 'O descanso', aquecimento: 'O aquecimento', serie: 'A série' }[f.tipo]
  const atraso = textoAtraso(oque, f.em, f.visto ?? f.em)
  return (
    <section className="cartao fim-timer" role="status" aria-live="assertive">
      <p className="fim-timer-titulo">{f.tipo === 'serie' ? 'Série concluída' : `${oque.replace(/^O /, '').replace(/^./, (c) => c.toUpperCase())} acabou`}</p>
      <p className="fim-timer-numero">Série {sessao.serieAtual}</p>
      <p className="fim-timer-nome">{ex.nome}</p>
      {atraso && <p className="texto-2">{atraso}.</p>}
    </section>
  )
}

function Descanso({ sessao, agora, salvar, abrirComoFazer }: { sessao: Sessao; agora: number; salvar: (s: Sessao) => void; abrirComoFazer: () => void }) {
  const restante = (sessao.descansoAte! - agora) / 1000
  const item = itemDaVez(sessao)
  const ex = porId(item.exercicioId)!
  const acabando = restante <= 3
  return (
    <section className={`cartao descanso${acabando ? ' acabando' : ''}`} aria-labelledby="titulo-descanso">
      <h2 id="titulo-descanso">Descanso</h2>
      <p className="relogio" role="timer" aria-live="off">{formatarTempo(restante)}</p>
      <p className="texto-2">A seguir: {ex.nome}, série {sessao.serieAtual} de {item.series}</p>
      <div className="linha-botoes">
        <Botao variante="secundario" className="botao-execucao" onClick={() => salvar({ ...sessao, descansoAte: sessao.descansoAte! + 15000 })}>+15 s</Botao>
        <Botao className="botao-execucao" onClick={() => salvar({ ...sessao, descansoAte: undefined })}>Pular</Botao>
      </div>
      <Botao variante="texto" onClick={abrirComoFazer}><IconeLista /> Como fazer</Botao>
    </section>
  )
}

function Serie({ sessao, agora, salvar, perfil, abrirComoFazer }: {
  sessao: Sessao; agora: number; salvar: (s: Sessao) => void; perfil: Perfil; abrirComoFazer: () => void
}) {
  const item = itemDaVez(sessao)
  const ex = porId(item.exercicioId)!
  // O campo de carga sai da resistência do exercício, não da lista de equipamentos.
  const campo = campoDeCarga(ex)
  const usaCarga = campo === 'carga'
  const cargaExtra = campo === 'extra'
  const anterior = ultimaCarga(ex.id)
  const [reps, setReps] = useState(item.repeticoes?.[1] ?? 0)
  const carga = sessao.cargas[ex.id] ?? anterior ?? 0
  const chaveEsq = `${ex.id}:esquerda`
  const cargaEsq = sessao.cargas[chaveEsq] ?? ultimaCarga(ex.id, true) ?? carga
  const doisLados = !!ex.unilateral && usaCarga
  const halter = ex.equipamento.includes('halteres')
  const ajudaAnterior = ultimoValor(ex.id, 'ajudaKg')
  const ajuda = sessao.cargas[`${ex.id}:ajuda`] ?? ajudaAnterior ?? 0
  const elastico = sessao.elasticos?.[ex.id] ?? ultimoValor(ex.id, 'elastico') ?? 'medio'
  const mudarCarga = (chave: string, v: number) => salvar({ ...sessao, cargas: { ...sessao.cargas, [chave]: v } })
  const [folha, setFolha] = useState<'trocar' | null>(null)
  const correndo = sessao.cronometroAte !== undefined

  const concluir = () => {
    prepararSom()
    const dados = item.segundos
      ? { segundos: correndo ? Math.round(item.segundos - (sessao.cronometroAte! - agora) / 1000) : item.segundos }
      : { repeticoes: reps }
    const cargas = usaCarga ? { cargaKg: carga, ...(doisLados ? { cargaKgEsquerda: cargaEsq } : {}) }
      : cargaExtra && carga > 0 ? { cargaKg: carga }
        : campo === 'ajuda' ? { ajudaKg: ajuda }
          : campo === 'elastico' ? { elastico }
            : {}
    salvar(concluirSerie({ ...sessao, fimTimer: undefined }, { ...dados, ...cargas }, Date.now()))
  }

  const alternativas = alternativasPara(ex.id, perfil, EXERCICIOS, sessao.itens.map((i) => i.exercicioId))

  return (
    <>
      <section className="cartao serie">
        <h2 className="serie-nome">{ex.nome}</h2>
        <p className="serie-numero">Série {sessao.serieAtual} de {item.series}</p>
        {item.repeticoes ? (
          <>
            <p className="texto-2">Meta: {item.repeticoes[0]} a {item.repeticoes[1]} repetições</p>
            {item.pesoDoCorpo && <p className="texto-2 pequeno">{ORIENTACAO_PESO_DO_CORPO}</p>}
            <Contador rotulo="Repetições feitas" valor={reps} aoMudar={setReps} min={0} max={100} grande />
          </>
        ) : (
          <>
            <p className="texto-2">Meta: {item.segundos} segundos</p>
            <p className="relogio" role="timer">
              {formatarTempo(correndo ? (sessao.cronometroAte! - agora) / 1000 : item.segundos!)}
            </p>
          </>
        )}
        {usaCarga && (
          <>
            <Contador rotulo={doisLados ? 'Carga do lado direito' : halter ? 'Peso de um halter' : 'Carga'} unidade="kg" valor={carga} passo={0.5} min={0} max={500} grande
              aoMudar={(v) => mudarCarga(ex.id, v)} />
            {doisLados && (
              <Contador rotulo="Carga do lado esquerdo" unidade="kg" valor={cargaEsq} passo={0.5} min={0} max={500} grande
                aoMudar={(v) => mudarCarga(chaveEsq, v)} />
            )}
            <p className="texto-2 pequeno">
              {halter && 'Informe o peso de um halter. '}
              {doisLados && 'Faça todas as repetições de um lado e depois do outro. '}
              {anterior !== undefined ? `Na última vez: ${formatarKg(anterior)} kg. ` : 'Primeira vez com este exercício. '}
              {ORIENTACAO_CARGA}
            </p>
          </>
        )}
        {campo === 'ajuda' && (
          <>
            <Contador rotulo="Peso de ajuda" unidade="kg" valor={ajuda} passo={0.5} min={0} max={300} grande
              aoMudar={(v) => mudarCarga(`${ex.id}:ajuda`, v)} />
            <p className="texto-2 pequeno">
              {ajudaAnterior !== undefined ? `Na última vez: ${formatarKg(ajudaAnterior)} kg de ajuda. ` : ''}
              Aqui, menos ajuda é evolução.
            </p>
          </>
        )}
        {campo === 'elastico' && (
          <Opcoes<'leve' | 'medio' | 'forte'> legenda="Elástico" colunas={3} valor={elastico}
            opcoes={[{ valor: 'leve', rotulo: 'Leve' }, { valor: 'medio', rotulo: 'Médio' }, { valor: 'forte', rotulo: 'Forte' }]}
            aoMudar={(v) => salvar({ ...sessao, elasticos: { ...(sessao.elasticos ?? {}), [ex.id]: v as 'leve' | 'medio' | 'forte' } })} />
        )}
        {cargaExtra && (
          <Contador rotulo="Carga extra (opcional)" unidade="kg" valor={carga} passo={0.5} min={0} max={200}
            aoMudar={(v) => mudarCarga(ex.id, v)} />
        )}
      </section>

      {item.segundos && !correndo ? (
        <Botao grande className="botao-execucao" onClick={() => { prepararSom(); salvar({ ...sessao, cronometroAte: Date.now() + item.segundos! * 1000 }) }}>
          Começar {item.segundos} s
        </Botao>
      ) : (
        <Botao grande className="botao-execucao" onClick={concluir}>Concluir série</Botao>
      )}

      <div className="linha-botoes">
        <Botao variante="secundario" onClick={abrirComoFazer}><IconeLista /> Como fazer</Botao>
        <Botao variante="secundario" onClick={() => setFolha('trocar')}><IconeTrocar /> Trocar</Botao>
      </div>
      <p className="texto-2 pequeno centro">Se sentir dor, pare o exercício.</p>

      <Folha aberta={folha === 'trocar'} titulo="Trocar exercício" aoFechar={() => setFolha(null)}>
        {alternativas.length === 0 ? (
          <p className="texto-2">Ainda não há outro exercício compatível com o seu local e equipamento. A biblioteca vai crescer.</p>
        ) : (
          <div className="pilha">
            {alternativas.map((a) => (
              <Botao key={a.id} variante="secundario" onClick={() => { salvar(trocarExercicio(sessao, a.id)); setFolha(null) }}>
                {a.nome}
              </Botao>
            ))}
          </div>
        )}
      </Folha>
    </>
  )
}
