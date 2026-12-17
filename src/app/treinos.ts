// Treinos salvos: até 5, um ativo. O ativo também fica em "plano", que o resto do app usa.
import { gravar, ler, remover } from '../dados/armazenamento'
import { MONTADOR } from '../treino/config'
import type { Plano } from '../treino/tipos'

/** Treino do personal: só leitura no app. */
export const podeEditar = (plano: Plano | null | undefined) => !!plano && plano.origem !== 'personal'

export const TEXTO_PERSONAL = 'Seu treino é montado pelo seu personal. Fale com ele para mudar.'

/** Treinos salvos. Quem só tem o plano antigo vê ele como único treino. */
export function treinosSalvos(): Plano[] {
  const lista = ler('treinos') ?? []
  const ativo = ler('plano')
  if (ativo && !lista.some((t) => t.id === ativo.id)) return [ativo, ...lista]
  return lista
}

/** Guarda o plano ativo também na lista de treinos salvos (substitui o de mesmo id). */
export function sincronizarAtivo() {
  const ativo = ler('plano')
  if (!ativo?.id) return
  const lista = ler('treinos') ?? []
  const i = lista.findIndex((t) => t.id === ativo.id)
  gravar('treinos', i >= 0 ? lista.map((t, k) => (k === i ? ativo : t)) : [...lista, ativo])
}

export const cabeMaisUm = () => treinosSalvos().length < MONTADOR.maxTreinosSalvos

/** Salva um treino. `ativar` também o deixa como o treino da semana. Devolve false se já há 5 e este é novo. */
export function salvarTreino(plano: Plano, ativar: boolean): boolean {
  const lista = treinosSalvos()
  const existe = lista.some((t) => t.id === plano.id)
  if (!existe && lista.length >= MONTADOR.maxTreinosSalvos) return false
  gravar('treinos', existe ? lista.map((t) => (t.id === plano.id ? plano : t)) : [...lista, plano])
  if (ativar || ler('plano')?.id === plano.id) {
    // Trocar de treino no meio de uma sessão: a sessão é de outro treino e sai.
    if (ativar && ler('plano')?.id !== plano.id) remover('sessao')
    gravar('plano', plano)
  }
  return true
}

export function ativarTreino(id: string) {
  const t = treinosSalvos().find((x) => x.id === id)
  if (t) salvarTreino(t, true)
}

/** Apaga um treino salvo. O ativo não pode ser apagado (troque antes). */
export function apagarTreino(id: string): boolean {
  if (ler('plano')?.id === id) return false
  gravar('treinos', treinosSalvos().filter((t) => t.id !== id))
  return true
}

/** Id novo para um treino montado pela pessoa. */
export const novoIdTreino = () => `t${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`

/**
 * Guarda o treino que está sendo montado. Na lista, sempre. Se ele é o ativo, a semana só recebe
 * a versão nova quando ela não tem nada que impeça o treino (dia vazio, número fora do limite).
 */
export function guardarEdicao(plano: Plano, valido: boolean, idAnterior = plano.id) {
  const lista = treinosSalvos().filter((t) => t.id !== idAnterior || idAnterior === plano.id)
  const existe = lista.some((t) => t.id === plano.id)
  gravar('treinos', existe ? lista.map((t) => (t.id === plano.id ? plano : t)) : [...lista, plano])
  const ativo = ler('plano')
  if (valido && ativo && (ativo.id === plano.id || ativo.id === idAnterior)) gravar('plano', plano)
}
