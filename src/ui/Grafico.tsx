// Gráfico de evolução em SVG, sem biblioteca: uma linha laranja, os pontos e os valores das pontas.
import type { Ponto } from '../treino/evolucao'

const L = 320
const A = 150
const M = { esq: 40, dir: 12, topo: 14, base: 24 }

const dataCurta = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
const num = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })

export function Grafico({ pontos, unidade, rotulo }: { pontos: Ponto[]; unidade: string; rotulo: string }) {
  const ts = pontos.map((p) => new Date(p.data).getTime())
  const vs = pontos.map((p) => p.valor)
  const [t0, t1] = [Math.min(...ts), Math.max(...ts)]
  let [v0, v1] = [Math.min(...vs), Math.max(...vs)]
  if (v0 === v1) { v0 -= 1; v1 += 1 }
  const folga = (v1 - v0) * 0.1
  v0 = Math.max(0, v0 - folga); v1 += folga
  const x = (t: number) => (t1 === t0 ? (M.esq + L - M.dir) / 2 : M.esq + ((t - t0) / (t1 - t0)) * (L - M.esq - M.dir))
  const y = (v: number) => A - M.base - ((v - v0) / (v1 - v0)) * (A - M.topo - M.base)
  const linha = pontos.map((p, i) => `${i ? 'L' : 'M'}${x(ts[i]).toFixed(1)} ${y(p.valor).toFixed(1)}`).join('')
  const resumo = `${rotulo}: de ${num(vs[0])} ${unidade} em ${dataCurta(pontos[0].data)} a ${num(vs[vs.length - 1])} ${unidade} em ${dataCurta(pontos[pontos.length - 1].data)}, em ${pontos.length} sessões.`
  return (
    <svg viewBox={`0 0 ${L} ${A}`} className="grafico" role="img" aria-label={resumo}>
      {[v0, (v0 + v1) / 2, v1].map((v) => (
        <g key={v}>
          <line x1={M.esq} x2={L - M.dir} y1={y(v)} y2={y(v)} className="grafico-grade" />
          <text x={M.esq - 6} y={y(v) + 4} textAnchor="end" className="grafico-texto">{num(v)}</text>
        </g>
      ))}
      <path d={linha} className="grafico-linha" />
      {pontos.map((p, i) => <circle key={p.data} cx={x(ts[i])} cy={y(p.valor)} r={3.5} className="grafico-ponto" />)}
      <text x={M.esq} y={A - 6} className="grafico-texto">{dataCurta(pontos[0].data)}</text>
      <text x={L - M.dir} y={A - 6} textAnchor="end" className="grafico-texto">{dataCurta(pontos[pontos.length - 1].data)}</text>
    </svg>
  )
}
