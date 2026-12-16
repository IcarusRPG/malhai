// Contas da semana: o que já foi feito e qual é o treino de hoje.
import type { Plano, RegistroTreino } from './tipos'

/** Segunda-feira 00:00 da semana da data. */
export function inicioDaSemana(data: Date): Date {
  const d = new Date(data.getFullYear(), data.getMonth(), data.getDate())
  const dia = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - dia)
  return d
}

export function registrosDaSemana(historico: RegistroTreino[], hoje: Date): RegistroTreino[] {
  const ini = inicioDaSemana(hoje).getTime()
  const fim = ini + 7 * 86400000
  return historico.filter((r) => {
    const t = new Date(r.data).getTime()
    return t >= ini && t < fim
  })
}

/** Próximo treino: o primeiro dia do plano ainda não feito nesta semana; se todos foram, recomeça. */
export function proximoDia(plano: Plano, historico: RegistroTreino[], hoje: Date): { indice: number; semanaCompleta: boolean } {
  const feitos = new Set(registrosDaSemana(historico, hoje).map((r) => r.diaIndice))
  const indice = plano.dias.findIndex((_, i) => !feitos.has(i))
  if (indice === -1) {
    const ultimo = historico[historico.length - 1]
    return { indice: ultimo ? (ultimo.diaIndice + 1) % plano.dias.length : 0, semanaCompleta: true }
  }
  return { indice, semanaCompleta: false }
}
