// Contas da semana: o que já foi feito, qual é o treino de hoje e o aviso de força em dias seguidos.
import type { Plano, RegistroAtividade, RegistroTreino } from './tipos'

const DIA_MS = 86400000

/** Segunda-feira 00:00 da semana da data. */
export function inicioDaSemana(data: Date): Date {
  const d = new Date(data.getFullYear(), data.getMonth(), data.getDate())
  const dia = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - dia)
  return d
}

/** Dia da semana com segunda = 0 e domingo = 6. */
export const diaDaSemana = (data: Date) => (data.getDay() + 6) % 7

export function registrosDaSemana(historico: RegistroTreino[], hoje: Date): RegistroTreino[] {
  const ini = inicioDaSemana(hoje).getTime()
  const fim = ini + 7 * DIA_MS
  return historico.filter((r) => {
    const t = new Date(r.data).getTime()
    return t >= ini && t < fim
  })
}

export interface Proximo {
  indice: number
  /** O treino sugerido é o marcado para hoje no plano. */
  ehHoje: boolean
  semanaCompleta: boolean
}

/**
 * Treino sugerido: o marcado para hoje, se ainda não foi feito; senão, o primeiro da semana
 * ainda não feito; se todos foram, recomeça.
 */
export function proximoDia(plano: Plano, historico: RegistroTreino[], hoje: Date): Proximo {
  const feitos = new Set(registrosDaSemana(historico, hoje).map((r) => r.diaIndice))
  const deHoje = plano.dias.findIndex((d) => d.diaSemana === diaDaSemana(hoje))
  if (deHoje >= 0 && !feitos.has(deHoje)) return { indice: deHoje, ehHoje: true, semanaCompleta: false }
  const indice = plano.dias.findIndex((_, i) => !feitos.has(i))
  if (indice === -1) {
    const ultimo = historico[historico.length - 1]
    return { indice: ultimo ? (ultimo.diaIndice + 1) % plano.dias.length : 0, ehHoje: false, semanaCompleta: true }
  }
  return { indice, ehHoje: false, semanaCompleta: false }
}

/**
 * Fazer este treino hoje deixa dois dias de força seguidos com os mesmos músculos?
 * Superior depois de inferior (ou o contrário) não conta. O app só avisa, não impede.
 */
export function forcaSeguida(plano: Plano, historico: RegistroTreino[], diaIndice: number, hoje: Date): boolean {
  const dia = plano.dias[diaIndice]
  if (!dia || dia.tipo !== 'forca') return false
  const hojeIni = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()).getTime()
  const vizinho = (r: RegistroTreino) => {
    const t = new Date(r.data).getTime()
    return t >= hojeIni - DIA_MS && t < hojeIni
  }
  return historico.some((r) => {
    if (!vizinho(r) || r.tipo === 'leve') return false
    const outro = plano.dias[r.diaIndice]
    if (!outro || outro.tipo !== 'forca') return true
    return outro.foco === dia.foco || outro.foco === 'corpo-inteiro' || dia.foco === 'corpo-inteiro'
  })
}

/** Data local AAAA-MM-DD. */
export const dataLocal = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Atividades registradas (corrida, yoga…) na semana da data, com o total de minutos. */
export function atividadesDaSemana(atividades: RegistroAtividade[], hoje: Date) {
  const ini = dataLocal(inicioDaSemana(hoje))
  const fim = dataLocal(new Date(inicioDaSemana(hoje).getTime() + 7 * DIA_MS + 3600000))
  const lista = atividades.filter((a) => a.data >= ini && a.data < fim)
  return { lista, minutos: lista.reduce((s, a) => s + a.minutos, 0), km: lista.reduce((s, a) => s + (a.km ?? 0), 0) }
}

/** Confere um registro de atividade digitado. Devolve a mensagem de erro ou vazio. */
export function erroAtividade(a: Partial<RegistroAtividade>, hoje: Date): string {
  if (!a.atividadeId) return 'Escolha a atividade.'
  if (!a.data || a.data > dataLocal(hoje)) return 'Escolha uma data até hoje.'
  if (!a.minutos || !(a.minutos >= 1) || a.minutos > 600) return 'Informe a duração em minutos, de 1 a 600.'
  if (a.km !== undefined && (!(a.km > 0) || a.km > 300)) return 'Informe a distância em km, de 0,1 a 300, ou deixe em branco.'
  return ''
}
