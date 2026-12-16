// Andamento do treino: funções puras, para testar e para salvar o estado a cada passo.
import type { Plano, RegistroTreino, Sessao, SerieFeita } from './tipos'

export function novaSessao(plano: Plano, diaIndice: number, agora: number): Sessao {
  return {
    diaIndice,
    iniciadaEm: agora,
    itens: plano.dias[diaIndice].itens.map((i) => ({ ...i })),
    itemAtual: 0,
    serieAtual: 1,
    cargas: {},
    feitas: [],
  }
}

export const sessaoTerminou = (s: Sessao) => s.itemAtual >= s.itens.length

/** Registra a série, avança e inicia o descanso (exceto depois da última série do treino). */
export function concluirSerie(s: Sessao, dados: Omit<SerieFeita, 'exercicioId' | 'serie'>, agora: number): Sessao {
  const item = s.itens[s.itemAtual]
  const feitas = [...s.feitas, { exercicioId: item.exercicioId, serie: s.serieAtual, ...dados }]
  const ultimaSerie = s.serieAtual >= item.series
  const ultimoItem = s.itemAtual >= s.itens.length - 1
  const proximo: Sessao = {
    ...s,
    feitas,
    cronometroAte: undefined,
    itemAtual: ultimaSerie ? s.itemAtual + 1 : s.itemAtual,
    serieAtual: ultimaSerie ? 1 : s.serieAtual + 1,
  }
  proximo.descansoAte = ultimaSerie && ultimoItem ? undefined : agora + item.descanso * 1000
  return proximo
}

export function trocarExercicio(s: Sessao, novoId: string): Sessao {
  const itens = s.itens.map((i, k) => (k === s.itemAtual ? { ...i, exercicioId: novoId } : i))
  return { ...s, itens }
}

export function registroDe(s: Sessao, nomeDia: string, agora: number): RegistroTreino {
  return {
    data: new Date(agora).toISOString(),
    diaIndice: s.diaIndice,
    nomeDia,
    duracaoSeg: Math.round((agora - s.iniciadaEm) / 1000),
    feitas: s.feitas,
  }
}
