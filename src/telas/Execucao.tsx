// Execução do treino: boneco no topo, série, repetições, carga, descanso e cronômetro.
// O estado é salvo a cada toque; recarregar a página continua de onde parou.
import { useEffect, useState } from 'react'
import { AnimacaoExercicio } from '../ui/Midia'
import { finalizarSessao } from '../app/acoes'
import { navegar } from '../app/rota'
import { avisar, prepararSom } from '../app/som'
import { useAgora, useDado, useTelaAcesa } from '../app/useDado'
import { gravar, ultimaCarga } from '../dados/armazenamento'
import { EXERCICIOS, porId } from '../exercicios'
import { AQUECIMENTO } from '../treino/config'
import { alternativasPara, ORIENTACAO_CARGA, ORIENTACAO_PESO_DO_CORPO } from '../treino/regras'
import { concluirSerie, sessaoTerminou, trocarExercicio } from '../treino/sessao'
import type { Perfil, Plano, Sessao } from '../treino/tipos'
import { Botao, Confirmar, Contador, Folha, formatarTempo, Pagina, Redirecionar } from '../ui/componentes'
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
  const dia = plano.dias[sessao.diaIndice]
  const terminou = sessaoTerminou(sessao)
  const salvar = (s: Sessao) => gravar('sessao', s)
  const [encerrar, setEncerrar] = useState(false)
  // Instruções por cima do treino: o relógio continua e a série não muda.
  const [comoFazer, setComoFazer] = useState(false)

  // Fim do descanso e da série por tempo, conferidos pelo relógio do aparelho.
  useEffect(() => {
    if (sessao.descansoAte !== undefined && agora >= sessao.descansoAte) {
      avisar('troca')
      salvar({ ...sessao, descansoAte: undefined })
    }
    if (sessao.aquecimentoAte !== undefined && agora >= sessao.aquecimentoAte) {
      avisar('fim')
      salvar({ ...sessao, aquecimento: 'feito', aquecimentoAte: undefined })
    }
    if (sessao.cronometroAte !== undefined && agora >= sessao.cronometroAte) {
      const item = sessao.itens[sessao.itemAtual]
      avisar('fim')
      salvar(concluirSerie(sessao, { segundos: item.segundos }, Date.now()))
    }
  }, [agora, sessao])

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

  const item = sessao.itens[sessao.itemAtual]
  const ex = porId(item.exercicioId)!
  const emDescanso = sessao.descansoAte !== undefined && agora < sessao.descansoAte

  return (
    <Pagina titulo={dia.nome} voltar="semana" acao={cabecalho} rodape>
      <div className="execucao">
        <AnimacaoExercicio key={ex.id} exercicio={ex} destacar={false} />
        <p className="texto-2 progresso-exercicio">Exercício {sessao.itemAtual + 1} de {sessao.itens.length}</p>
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

function Descanso({ sessao, agora, salvar, abrirComoFazer }: { sessao: Sessao; agora: number; salvar: (s: Sessao) => void; abrirComoFazer: () => void }) {
  const restante = (sessao.descansoAte! - agora) / 1000
  const item = sessao.itens[sessao.itemAtual]
  const ex = porId(item.exercicioId)!
  return (
    <section className="cartao descanso" aria-labelledby="titulo-descanso">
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
  const item = sessao.itens[sessao.itemAtual]
  const ex = porId(item.exercicioId)!
  const usaCarga = ex.equipamento.some((e) => e === 'barra' || e === 'halteres' || e === 'polia')
  const anterior = ultimaCarga(ex.id)
  const [reps, setReps] = useState(item.repeticoes?.[1] ?? 0)
  const carga = sessao.cargas[ex.id] ?? anterior ?? 0
  const chaveEsq = `${ex.id}:esquerda`
  const cargaEsq = sessao.cargas[chaveEsq] ?? ultimaCarga(ex.id, true) ?? carga
  const doisLados = !!ex.unilateral
  const halter = ex.equipamento.includes('halteres')
  const [folha, setFolha] = useState<'trocar' | null>(null)
  const correndo = sessao.cronometroAte !== undefined

  const concluir = () => {
    prepararSom()
    const dados = item.segundos
      ? { segundos: correndo ? Math.round(item.segundos - (sessao.cronometroAte! - agora) / 1000) : item.segundos }
      : { repeticoes: reps }
    const cargas = usaCarga ? { cargaKg: carga, ...(doisLados ? { cargaKgEsquerda: cargaEsq } : {}) } : {}
    salvar(concluirSerie(sessao, { ...dados, ...cargas }, Date.now()))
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
            <Contador rotulo={doisLados ? 'Carga do lado direito' : halter ? 'Peso de um halter' : 'Carga'} unidade="kg" valor={carga} passo={1} min={0} max={500} grande
              aoMudar={(v) => salvar({ ...sessao, cargas: { ...sessao.cargas, [ex.id]: v } })} />
            {doisLados && (
              <Contador rotulo="Carga do lado esquerdo" unidade="kg" valor={cargaEsq} passo={1} min={0} max={500} grande
                aoMudar={(v) => salvar({ ...sessao, cargas: { ...sessao.cargas, [chaveEsq]: v } })} />
            )}
            <p className="texto-2 pequeno">
              {halter && 'Informe o peso de um halter. '}
              {doisLados && 'Faça todas as repetições de um lado e depois do outro. '}
              {anterior !== undefined ? `Na última vez: ${anterior} kg. ` : 'Primeira vez com este exercício. '}
              {ORIENTACAO_CARGA}
            </p>
          </>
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
