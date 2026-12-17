// Cronômetro de HIIT: preparo, esforço, descanso e rodadas, com som e vibração opcionais.
// O tempo vem do relógio do aparelho, então não atrasa com a tela em segundo plano.
import { useEffect, useRef, useState } from 'react'
import { AnimacaoExercicio } from '../ui/Midia'
import { finalizarSessao } from '../app/acoes'
import { avisar, prepararSom } from '../app/som'
import { useAgora, useDado, useTelaAcesa } from '../app/useDado'
import { gravar, ler, PREFERENCIAS_PADRAO } from '../dados/armazenamento'
import { EXERCICIOS, porId } from '../exercicios'
import type { BlocoHiit } from '../treino/tipos'
import { Alternar, Botao, Contador, formatarTempo, Pagina, Redirecionar } from '../ui/componentes'

type Tipo = 'preparo' | 'esforco' | 'descanso'
interface Fase { tipo: Tipo; inicio: number; fim: number; rodada: number }

export function fasesDoHiit(c: BlocoHiit): Fase[] {
  const fases: Fase[] = []
  let t = 0
  if (c.preparo > 0) { fases.push({ tipo: 'preparo', inicio: 0, fim: c.preparo, rodada: 0 }); t = c.preparo }
  for (let r = 1; r <= c.rodadas; r++) {
    fases.push({ tipo: 'esforco', inicio: t, fim: t + c.esforco, rodada: r }); t += c.esforco
    if (r < c.rodadas && c.descanso > 0) { fases.push({ tipo: 'descanso', inicio: t, fim: t + c.descanso, rodada: r }); t += c.descanso }
  }
  return fases
}

/** Como fazer o polichinelo sem saltar, enquanto a versão animada não está na biblioteca. */
const SEM_SALTO_TEXTO = 'Sem saltos: abra uma perna para o lado e depois a outra, levantando os braços, sempre com um pé no chão. Mesmo tempo de esforço, no seu ritmo.'

function OpcaoSemSalto({ config, original, mudar }: { config: BlocoHiit; original: BlocoHiit; mudar: (p: Partial<BlocoHiit>) => void }) {
  const ex = porId(config.exercicioId)
  const alternativo = original.exercicioSemSalto && porId(original.exercicioSemSalto)
  if (alternativo) {
    const ligado = config.exercicioId === alternativo.id
    return <Alternar rotulo="Versão sem saltos" ligado={ligado} aoMudar={(v) => mudar({ exercicioId: v ? alternativo.id : original.exercicioId })} />
  }
  if (!ex || ex.impacto === 'baixo') return null
  // Sem saltos: a primeira alternativa de baixo impacto do próprio exercício; se não houver, a explicação geral.
  const troca = ex.alternativas.map(porId).find((a) => a && a.impacto === 'baixo' && a.equipamento.length === 0)
  if (troca && config.exercicioId !== 'polichinelo') {
    return <p className="texto-2 pequeno">Sem saltos: troque por {troca.nome.toLowerCase()}, no mesmo tempo de esforço, no seu ritmo.</p>
  }
  return <p className="texto-2 pequeno">{SEM_SALTO_TEXTO}</p>
}

const NOME_FASE: Record<Tipo, string> = { preparo: 'Prepare-se', esforco: 'Esforço', descanso: 'Descanso' }

/** No HIIT avulso entram os exercícios sem equipamento: os de repetição e os de cardio (como os tiros de corrida). */
const servePraHiit = (e: (typeof EXERCICIOS)[number]) =>
  e.equipamento.length === 0 && (e.medida === 'repeticoes' || e.grupo === 'cardio')

const PADRAO: BlocoHiit = { exercicioId: 'polichinelo', preparo: 10, esforco: 30, descanso: 30, rodadas: 8 }

export function Hiit({ doTreino }: { doTreino: boolean }) {
  const plano = useDado('plano')
  const sessao = useDado('sessao')
  const bloco = doTreino && plano && sessao ? plano.dias[sessao.diaIndice].hiit : undefined
  if (doTreino && !bloco) return <Redirecionar para="execucao" />
  return <HiitTela inicial={bloco ?? PADRAO} doTreino={doTreino} />
}

function HiitTela({ inicial, doTreino }: { inicial: BlocoHiit; doTreino: boolean }) {
  const [config, setConfig] = useState(inicial)
  const [rodando, setRodando] = useState<{ inicio: number; pausadoEm?: number; pausas: number } | null>(null)
  const prefs = useDado('preferencias') ?? PREFERENCIAS_PADRAO
  const agora = useAgora(!!rodando && rodando.pausadoEm === undefined, 200)
  useTelaAcesa(!!rodando)
  const fases = fasesDoHiit(config)
  const total = fases[fases.length - 1]?.fim ?? 0
  const decorrido = rodando ? ((rodando.pausadoEm ?? agora) - rodando.inicio - rodando.pausas) / 1000 : 0
  const indice = fases.findIndex((f) => decorrido < f.fim)
  const acabou = !!rodando && indice === -1
  const fase = indice >= 0 ? fases[indice] : undefined
  const ultimo = useRef({ indice: -1, segundo: -1 })

  // Avisos de troca de fase e contagem dos 3 últimos segundos.
  useEffect(() => {
    if (!rodando || rodando.pausadoEm !== undefined) return
    if (acabou) {
      if (ultimo.current.indice !== -2) { avisar('fim'); ultimo.current.indice = -2 }
      return
    }
    if (indice !== ultimo.current.indice) {
      if (ultimo.current.indice >= 0) avisar('troca')
      ultimo.current = { indice, segundo: -1 }
    }
    const resta = Math.ceil(fase!.fim - decorrido)
    if (resta <= 3 && resta >= 1 && resta !== ultimo.current.segundo) {
      ultimo.current.segundo = resta
      avisar('contagem')
    }
  }, [decorrido, indice, acabou, rodando, fase])

  const ex = porId(config.exercicioId) ?? EXERCICIOS[0]
  // No treino, o HIIT feito conta no histórico mesmo num dia leve sem séries.
  useEffect(() => {
    if (!acabou || !doTreino) return
    const s = ler('sessao')
    if (s && !s.hiitFeito) gravar('sessao', { ...s, hiitFeito: true })
  }, [acabou, doTreino])
  const mudar = (p: Partial<BlocoHiit>) => setConfig((c) => ({ ...c, ...p }))
  const salvarPrefs = (p: Partial<typeof prefs>) => gravar('preferencias', { ...prefs, ...p })

  if (acabou) {
    return (
      <Pagina titulo="HIIT" voltar={doTreino ? undefined : 'semana'} nav={doTreino ? undefined : 'hiit'} rodape>
        <section className="cartao destaque-conquista">
          <p className="conquista-titulo">HIIT concluído!</p>
          <p>{config.rodadas} rodadas de {ex.nome.toLowerCase()} em {formatarTempo(total)}.</p>
        </section>
        {doTreino
          ? <Botao grande onClick={finalizarSessao}>Ver resumo do treino</Botao>
          : <Botao grande onClick={() => { setRodando(null); ultimo.current = { indice: -1, segundo: -1 } }}>Fazer de novo</Botao>}
      </Pagina>
    )
  }

  if (rodando && fase) {
    const resta = fase.fim - decorrido
    const pausado = rodando.pausadoEm !== undefined
    return (
      <Pagina titulo="HIIT" rodape>
        <div className={`hiit-ativo fase-${fase.tipo}`}>
          <AnimacaoExercicio key={ex.id} exercicio={ex} destacar={false} />
          <p className="hiit-fase" aria-live="polite">{NOME_FASE[fase.tipo]}</p>
          <p className="relogio relogio-grande" role="timer">{formatarTempo(resta)}</p>
          <p className="texto-2">
            {fase.tipo === 'preparo' ? `${config.rodadas} rodadas de ${ex.nome.toLowerCase()}` : `Rodada ${fase.rodada} de ${config.rodadas}`}
          </p>
          <div className="linha-botoes">
            <Botao variante="secundario" className="botao-execucao" onClick={() => setRodando(null)}>Parar</Botao>
            <Botao className="botao-execucao" onClick={() => setRodando((r) => r && (pausado
              ? { ...r, pausadoEm: undefined, pausas: r.pausas + (Date.now() - r.pausadoEm!) }
              : { ...r, pausadoEm: Date.now() }))}>
              {pausado ? 'Continuar' : 'Pausar'}
            </Botao>
          </div>
        </div>
      </Pagina>
    )
  }

  return (
    <Pagina titulo="HIIT" voltar={doTreino ? 'execucao' : undefined} nav={doTreino ? undefined : 'hiit'} rodape>
      <section className="cartao">
        <AnimacaoExercicio key={ex.id} exercicio={ex} destacar={false} />
        {doTreino ? (
          <>
            <p className="serie-nome">{ex.nome}</p>
            <OpcaoSemSalto config={config} original={inicial} mudar={mudar} />
          </>
        ) : (
          <label className="campo">
            <span className="campo-rotulo">Exercício</span>
            <select value={config.exercicioId} onChange={(e) => mudar({ exercicioId: e.target.value })}>
              {EXERCICIOS.filter(servePraHiit).map((e) => (
                <option key={e.id} value={e.id}>{e.nome}</option>
              ))}
            </select>
          </label>
        )}
        {!doTreino && <OpcaoSemSalto config={config} original={config} mudar={mudar} />}
      </section>
      <section className="cartao grade-2">
        <Contador rotulo="Preparo (s)" valor={config.preparo} passo={5} min={0} max={60} aoMudar={(v) => mudar({ preparo: v })} />
        <Contador rotulo="Rodadas" valor={config.rodadas} passo={1} min={1} max={30} aoMudar={(v) => mudar({ rodadas: v })} />
        <Contador rotulo="Esforço (s)" valor={config.esforco} passo={5} min={5} max={300} aoMudar={(v) => mudar({ esforco: v })} />
        <Contador rotulo="Descanso (s)" valor={config.descanso} passo={5} min={0} max={300} aoMudar={(v) => mudar({ descanso: v })} />
      </section>
      <section className="cartao">
        <Alternar rotulo="Aviso sonoro" ligado={prefs.som} aoMudar={(v) => salvarPrefs({ som: v })} />
        <Alternar rotulo="Vibração" ligado={prefs.vibracao} aoMudar={(v) => salvarPrefs({ vibracao: v })} />
        <p className="texto-2 pequeno">Duração total: {formatarTempo(total)}. Se sentir dor ou tontura, pare.</p>
      </section>
      <Botao grande className="botao-execucao" onClick={() => {
        prepararSom()
        ultimo.current = { indice: -1, segundo: -1 }
        setRodando({ inicio: Date.now(), pausas: 0 })
      }}>Começar</Botao>
    </Pagina>
  )
}
