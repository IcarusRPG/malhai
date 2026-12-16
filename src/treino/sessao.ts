// Andamento do treino: funções puras, para testar e para salvar o estado a cada passo.
import type { Plano, RegistroTreino, Sessao, SerieFeita } from './tipos'

/**
 * Começa um treino. `versoes` troca um exercício pela versão sugerida depois do último treino
 * (ex.: flexão com joelhos no lugar da flexão na parede).
 */
export function novaSessao(plano: Plano, diaIndice: number, agora: number, versoes: Record<string, string> = {}): Sessao {
  const dia = plano.dias[diaIndice]
  return {
    diaIndice,
    iniciadaEm: agora,
    itens: dia.itens.map((i) => ({ ...i, exercicioId: versoes[i.exercicioId] ?? i.exercicioId })),
    itemAtual: 0,
    serieAtual: 1,
    cargas: {},
    feitas: [],
    aquecimento: (dia.aquecimento ?? 0) > 0 ? 'pendente' : 'feito',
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

/** O treino conta no histórico se teve alguma série ou o HIIT. */
export const sessaoTemAlgo = (s: Sessao) => s.feitas.length > 0 || !!s.hiitFeito

export function registroDe(s: Sessao, plano: Plano, agora: number): RegistroTreino {
  const dia = plano.dias[s.diaIndice]
  return {
    data: new Date(agora).toISOString(),
    diaIndice: s.diaIndice,
    nomeDia: dia?.nome ?? 'Treino',
    tipo: dia?.tipo ?? 'forca',
    ...(s.hiitFeito ? { hiit: true } : {}),
    duracaoSeg: Math.round((agora - s.iniciadaEm) / 1000),
    feitas: s.feitas,
  }
}

/** Dia leve sem HIIT: a pessoa só marca que fez. */
export function registroLeve(plano: Plano, diaIndice: number, agora: number): RegistroTreino {
  return { data: new Date(agora).toISOString(), diaIndice, nomeDia: plano.dias[diaIndice].nome, tipo: 'leve', duracaoSeg: 0, feitas: [] }
}
