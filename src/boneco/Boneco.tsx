// Componentes React do boneco: desenho de uma cena, imagem parada e animação com controles.
import { useEffect, useMemo, useRef, useState } from 'react'
import { preparar, quadroNaFracao, quadroNoTempo } from './animacao'
import { AREA } from './esqueleto'
import { CONTORNO, CORES, montarCena, type Cena } from './desenho'
import { enquadramento, type Caixa } from './enquadrar'
import type { Exercicio } from './tipos'

export function CenaSvg({ cena, rotulo, className, caixa }: {
  cena: Cena; rotulo: string; className?: string; caixa?: Caixa
}) {
  const c = caixa ?? { x: 0, y: 0, w: AREA.largura, h: AREA.altura }
  return (
    <svg
      viewBox={`${c.x} ${c.y} ${c.w} ${c.h}`}
      className={className}
      {...(rotulo ? { role: 'img', 'aria-label': rotulo } : { 'aria-hidden': true })}
    >
      <line x1={c.x + 8} y1={AREA.chao} x2={c.x + c.w - 8} y2={AREA.chao} stroke={CORES.linha} strokeWidth={2} strokeLinecap="round" />
      {cena.camadas.map((c, i) => (
        <g key={i}>
          {c.contorno && c.formas.map((f, k) => (
            <path key={`c${k}`} d={f.d} fill={CORES.fundo} stroke={CORES.fundo} strokeWidth={(f.traco ?? 0) + CONTORNO * 2} strokeLinejoin="round" />
          ))}
          {c.formas.map((f, k) => (
            <path key={`f${k}`} d={f.d} fill={f.cor} stroke={f.traco ? f.cor : undefined} strokeWidth={f.traco} strokeLinejoin="round" />
          ))}
          {c.destaques.map((f, k) => (
            <path key={`d${k}`} d={f.d} fill={f.cor} fillOpacity={f.opacidade} stroke={f.cor} strokeOpacity={f.opacidade} strokeWidth={2} strokeLinejoin="round" />
          ))}
        </g>
      ))}
    </svg>
  )
}

/** Imagem parada gerada pelo próprio motor (cartões e movimento reduzido). */
export function BonecoParado({ exercicio, fracao, destacar = false, rotulo, className, proporcao = 1 }: {
  exercicio: Exercicio; fracao: number; destacar?: boolean; rotulo?: string; className?: string; proporcao?: number
}) {
  const [cena, caixa] = useMemo(() => {
    const prep = preparar(exercicio)
    return [montarCena(exercicio, quadroNaFracao(prep, fracao), { destacar }), enquadramento(prep, proporcao)] as const
  }, [exercicio, fracao, destacar, proporcao])
  return <CenaSvg cena={cena} caixa={caixa} rotulo={rotulo ?? `${exercicio.nome}: posição do movimento`} className={className} />
}

export function useMovimentoReduzido() {
  const consulta = '(prefers-reduced-motion: reduce)'
  const [reduzido, setReduzido] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(consulta).matches)
  useEffect(() => {
    const m = matchMedia(consulta)
    const ouvir = () => setReduzido(m.matches)
    m.addEventListener('change', ouvir)
    return () => m.removeEventListener('change', ouvir)
  }, [])
  return reduzido
}

const IconePlay = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
)
const IconePausa = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.5v13M15.5 5.5v13" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
)

/** Largura sobre altura da área do boneco animado. */
const PROPORCAO = 5 / 4

/** Animação com tocar/pausar, velocidade, barra de posição e destaque de músculos. */
export function BonecoAnimado({ exercicio, destacar }: { exercicio: Exercicio; destacar: boolean }) {
  const prep = useMemo(() => preparar(exercicio), [exercicio])
  const caixa = useMemo(() => enquadramento(prep, PROPORCAO), [prep])
  const reduzido = useMovimentoReduzido()
  const [tocando, setTocando] = useState(true)
  const [velocidade, setVelocidade] = useState<0.5 | 1>(1)
  const [tempo, setTempo] = useState(0)
  const tempoRef = useRef(0)

  // Volta ao começo quando troca de exercício.
  useEffect(() => { tempoRef.current = 0; setTempo(0) }, [prep])

  useEffect(() => {
    if (!tocando || reduzido) return
    let anterior: number | null = null
    let id = 0
    const passo = (agora: number) => {
      if (anterior !== null) {
        const dt = Math.min(0.1, (agora - anterior) / 1000)
        tempoRef.current = (tempoRef.current + dt * velocidade) % prep.total
        setTempo(tempoRef.current)
      }
      anterior = agora
      id = requestAnimationFrame(passo)
    }
    id = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(id)
  }, [tocando, velocidade, prep, reduzido])

  const cena = useMemo(
    () => montarCena(exercicio, quadroNoTempo(prep, tempo), { destacar }),
    [exercicio, prep, tempo, destacar],
  )

  if (reduzido) {
    return (
      <div className="boneco-reduzido">
        <figure>
          <BonecoParado exercicio={exercicio} fracao={0} destacar={destacar} rotulo={`${exercicio.nome}: posição inicial`} className="boneco-svg" proporcao={4 / 5} />
          <figcaption>Início</figcaption>
        </figure>
        <figure>
          <BonecoParado exercicio={exercicio} fracao={1} destacar={destacar} rotulo={`${exercicio.nome}: posição final`} className="boneco-svg" proporcao={4 / 5} />
          <figcaption>Fim</figcaption>
        </figure>
        <p className="nota">Seu aparelho pede movimento reduzido, então mostramos as posições paradas.</p>
      </div>
    )
  }

  const posicao = Math.round((tempo / prep.total) * 1000)
  return (
    <div className="boneco">
      <CenaSvg cena={cena} caixa={caixa} rotulo={`${exercicio.nome}: animação da execução`} className="boneco-svg" />
      <div className="controles">
        <button
          type="button"
          className="botao-icone"
          onClick={() => setTocando((t) => !t)}
          aria-label={tocando ? 'Pausar' : 'Tocar'}
        >
          {tocando ? <IconePausa /> : <IconePlay />}
        </button>
        <input
          type="range"
          className="barra-posicao"
          min={0}
          max={999}
          value={posicao}
          aria-label="Posição no movimento"
          aria-valuetext={`${Math.round(posicao / 10)}% do movimento`}
          onChange={(e) => {
            setTocando(false)
            tempoRef.current = (Number(e.target.value) / 1000) * prep.total
            setTempo(tempoRef.current)
          }}
        />
        <div className="velocidade" role="group" aria-label="Velocidade">
          {([0.5, 1] as const).map((v) => (
            <button key={v} type="button" aria-pressed={velocidade === v} onClick={() => setVelocidade(v)}>
              {v === 0.5 ? '0,5x' : '1x'}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
