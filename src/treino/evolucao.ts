// Evolução de um exercício a partir do histórico: medidas por sessão, gráfico e recordes.
// Funções puras, para testar sem a tela.
import type { ExercicioBase } from '../boneco/tipos'
import type { RegistroTreino, SerieFeita } from './tipos'

export interface SessaoDoExercicio { data: string; series: SerieFeita[] }

export type Medida = 'peso' | 'volume' | 'maximo' | 'repeticoes' | 'totalRepeticoes' | 'segundos'
export type Periodo = 30 | 90 | 365

export const NOME_MEDIDA: Record<Medida, string> = {
  peso: 'Maior peso',
  volume: 'Volume da sessão',
  maximo: 'Máximo estimado',
  repeticoes: 'Mais repetições',
  totalRepeticoes: 'Total de repetições',
  segundos: 'Maior tempo',
}
export const UNIDADE: Record<Medida, string> = {
  peso: 'kg', volume: 'kg', maximo: 'kg', repeticoes: 'rep.', totalRepeticoes: 'rep.', segundos: 's',
}
/** O máximo estimado só usa séries de até 10 repetições, onde a estimativa é mais confiável. */
export const MAX_REPS_ESTIMATIVA = 10
export const AVISO_MAXIMO = 'É uma estimativa. Não precisa testar esse peso.'

/** Sessões em que o exercício aparece, da mais antiga para a mais recente. */
export function sessoesDoExercicio(historico: RegistroTreino[], id: string): SessaoDoExercicio[] {
  return historico
    .map((r) => ({ data: r.data, series: r.feitas.filter((f) => f.exercicioId === id) }))
    .filter((s) => s.series.length > 0)
    .sort((a, b) => a.data.localeCompare(b.data))
}

/** Cargas de uma série: uma, ou as duas de um exercício feito um lado de cada vez. */
const cargas = (s: SerieFeita) => [s.cargaKg, s.cargaKgEsquerda].filter((c): c is number => c !== undefined && c > 0)

/** Fórmula de Epley: carga × (1 + repetições / 30). */
export const maximoEstimado = (carga: number, reps: number) => carga * (1 + reps / 30)

const arred = (n: number) => Math.round(n * 10) / 10

/** Valor de uma medida em uma sessão. Undefined se a sessão não tem dado para ela. */
export function valorNaSessao(s: SessaoDoExercicio, m: Medida): number | undefined {
  const series = s.series
  const max = (xs: number[]) => (xs.length ? arred(Math.max(...xs)) : undefined)
  switch (m) {
    case 'peso': return max(series.flatMap(cargas))
    case 'volume': {
      const v = series.reduce((t, f) => t + cargas(f).reduce((a, c) => a + c * (f.repeticoes ?? 0), 0), 0)
      return v > 0 ? arred(v) : undefined
    }
    case 'maximo': return max(series.filter((f) => (f.repeticoes ?? 0) > 0 && f.repeticoes! <= MAX_REPS_ESTIMATIVA)
      .flatMap((f) => cargas(f).map((c) => maximoEstimado(c, f.repeticoes!))))
    case 'repeticoes': return max(series.map((f) => f.repeticoes ?? 0).filter((r) => r > 0))
    case 'totalRepeticoes': {
      const t = series.reduce((a, f) => a + (f.repeticoes ?? 0), 0)
      return t > 0 ? t : undefined
    }
    case 'segundos': return max(series.map((f) => f.segundos ?? 0).filter((x) => x > 0))
  }
}

/** Medidas que fazem sentido para o exercício: com carga, com o peso do corpo ou por tempo. */
export function medidasDo(ex: ExercicioBase): Medida[] {
  if (ex.medida === 'segundos') return ['segundos']
  const temCarga = ex.equipamento.some((e) => e === 'barra' || e === 'halteres' || e === 'polia')
  return temCarga ? ['peso', 'volume', 'maximo'] : ['repeticoes', 'totalRepeticoes']
}

export interface Ponto { data: string; valor: number }

/** Pontos do gráfico no período, contados a partir de hoje. */
export function pontos(sessoes: SessaoDoExercicio[], m: Medida, periodo: Periodo, hoje: Date): Ponto[] {
  const inicio = hoje.getTime() - periodo * 86400000
  return sessoes
    .filter((s) => new Date(s.data).getTime() >= inicio)
    .map((s) => ({ data: s.data, valor: valorNaSessao(s, m) }))
    .filter((p): p is Ponto => p.valor !== undefined)
}

export interface Recorde { medida: Medida; valor: number; data: string }

/** Melhor valor de cada medida, com a data em que aconteceu pela primeira vez. */
export function recordes(sessoes: SessaoDoExercicio[], medidas: Medida[]): Recorde[] {
  const out: Recorde[] = []
  for (const m of medidas) {
    let melhor: Recorde | undefined
    for (const s of sessoes) {
      const v = valorNaSessao(s, m)
      if (v !== undefined && (!melhor || v > melhor.valor)) melhor = { medida: m, valor: v, data: s.data }
    }
    if (melhor) out.push(melhor)
  }
  return out
}
