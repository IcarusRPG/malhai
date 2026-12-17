// Contas da semana: o que já foi feito, qual é o treino de hoje e o aviso de força em dias seguidos.
import type { DiaTreino, Plano, RegistroAtividade, RegistroTreino } from './tipos'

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
  /** Id do dia sugerido. */
  id: string
  /** O treino sugerido é o marcado para hoje no plano. */
  ehHoje: boolean
  semanaCompleta: boolean
}

/** Id do dia de um registro. Registros antigos sem diaId já foram convertidos ao abrir o app; aqui só por segurança. */
export const diaDoRegistro = (r: RegistroTreino, plano: Plano) => r.diaId ?? plano.dias[r.diaIndice ?? -1]?.id

/**
 * Treino sugerido: o marcado para hoje, se ainda não foi feito; senão, o primeiro da semana
 * ainda não feito; se todos foram, recomeça. Dias de descanso não entram.
 */
export function proximoDia(plano: Plano, historico: RegistroTreino[], hoje: Date): Proximo {
  const feitos = new Set(registrosDaSemana(historico, hoje).map((r) => diaDoRegistro(r, plano)))
  const dias = plano.dias
  const deHoje = dias.find((d) => d.diaSemana === diaDaSemana(hoje))
  if (deHoje && !feitos.has(deHoje.id)) return { id: deHoje.id, ehHoje: true, semanaCompleta: false }
  const livre = dias.find((d) => !feitos.has(d.id))
  if (!livre) {
    const ultimo = historico[historico.length - 1]
    const k = ultimo ? dias.findIndex((d) => d.id === diaDoRegistro(ultimo, plano)) : -1
    return { id: dias[(k + 1) % dias.length].id, ehHoje: false, semanaCompleta: true }
  }
  return { id: livre.id, ehHoje: false, semanaCompleta: false }
}

/** Padrões de movimento de um dia (joelho, quadril, empurrar…), para comparar dias seguidos. */
export type PadroesDoDia = (dia: DiaTreino) => Set<string>

/**
 * Fazer este treino hoje deixa dois dias de força seguidos com os mesmos músculos?
 * Superior depois de inferior (ou o contrário) não conta. O app só avisa, não impede.
 * `padroes` diz o que cada dia trabalha; sem ele, compara pelo foco.
 */
export function forcaSeguida(plano: Plano, historico: RegistroTreino[], diaId: string, hoje: Date, padroes?: PadroesDoDia): boolean {
  const dia = plano.dias.find((d) => d.id === diaId)
  if (!dia || dia.tipo !== 'forca') return false
  const hojeIni = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()).getTime()
  const vizinho = (r: RegistroTreino) => {
    const t = new Date(r.data).getTime()
    return t >= hojeIni - DIA_MS && t < hojeIni
  }
  return historico.some((r) => {
    if (!vizinho(r) || r.tipo === 'leve' || r.tipo === 'cardio') return false
    const outro = plano.dias.find((d) => d.id === diaDoRegistro(r, plano))
    if (!outro || outro.tipo !== 'forca') return true
    if (padroes) {
      const [a, b] = [padroes(dia), padroes(outro)]
      return [...a].some((p) => p !== 'core' && b.has(p))
    }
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
