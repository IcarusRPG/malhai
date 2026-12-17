// Andamento do treino: funções puras, para testar e para salvar o estado a cada passo.
import type { DiaTreino, Plano, RegistroTreino, Sessao, SerieFeita } from './tipos'

/** Dia do plano pelo id fixo. */
export const diaPorId = (plano: Plano, id: string | undefined): DiaTreino | undefined => plano.dias.find((d) => d.id === id)

/**
 * Começa um treino. `versoes` troca um exercício pela versão sugerida depois do último treino
 * (ex.: flexão com joelhos no lugar da flexão na parede).
 */
export function novaSessao(plano: Plano, diaId: string, agora: number, versoes: Record<string, string> = {}): Sessao {
  const dia = diaPorId(plano, diaId)!
  return {
    diaId,
    diaIndice: plano.dias.indexOf(dia),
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

/** O item atual começa uma dupla (bi-set) com o próximo? */
export const emDupla = (s: Sessao, k = s.itemAtual) => !!s.itens[k]?.conjugado && k + 1 < s.itens.length

/** Índice do exercício da vez: na dupla, alterna entre os dois. */
export const indiceDaVez = (s: Sessao) => s.itemAtual + (emDupla(s) ? (s.vezNaDupla ?? 0) : 0)

/** Exercício da vez. */
export const itemDaVez = (s: Sessao) => s.itens[indiceDaVez(s)]

/**
 * Registra a série, avança e inicia o descanso (exceto depois da última série do treino).
 * Na dupla: faz a série do primeiro, passa direto para o segundo e só descansa depois dele.
 */
export function concluirSerie(s: Sessao, dados: Omit<SerieFeita, 'exercicioId' | 'serie'>, agora: number): Sessao {
  const item = itemDaVez(s)
  const feitas = [...s.feitas, { exercicioId: item.exercicioId, serie: s.serieAtual, ...dados }]
  const base: Sessao = { ...s, feitas, cronometroAte: undefined }

  if (emDupla(s)) {
    const [a, b] = [s.itens[s.itemAtual], s.itens[s.itemAtual + 1]]
    const vez = s.vezNaDupla ?? 0
    // Primeiro da dupla: segue para o segundo sem descanso, se ele ainda tem esta série.
    if (vez === 0 && s.serieAtual <= b.series) return { ...base, vezNaDupla: 1, descansoAte: undefined }
    const rodadas = Math.max(a.series, b.series)
    const fimDaDupla = s.serieAtual >= rodadas
    const proximaSerie = s.serieAtual + 1
    // Na próxima rodada, começa pelo primeiro se ele ainda tem série; senão, vai direto ao segundo.
    const proximaVez = !fimDaDupla && proximaSerie > a.series ? 1 : 0
    const proximo: Sessao = {
      ...base,
      vezNaDupla: fimDaDupla ? undefined : proximaVez,
      itemAtual: fimDaDupla ? s.itemAtual + 2 : s.itemAtual,
      serieAtual: fimDaDupla ? 1 : proximaSerie,
    }
    proximo.descansoAte = fimDaDupla && proximo.itemAtual >= s.itens.length ? undefined : agora + b.descanso * 1000
    return proximo
  }

  const ultimaSerie = s.serieAtual >= item.series
  const ultimoItem = s.itemAtual >= s.itens.length - 1
  const proximo: Sessao = {
    ...base,
    itemAtual: ultimaSerie ? s.itemAtual + 1 : s.itemAtual,
    serieAtual: ultimaSerie ? 1 : s.serieAtual + 1,
  }
  proximo.descansoAte = ultimaSerie && ultimoItem ? undefined : agora + item.descanso * 1000
  return proximo
}

export function trocarExercicio(s: Sessao, novoId: string): Sessao {
  const k = indiceDaVez(s)
  const itens = s.itens.map((i, j) => (j === k ? { ...i, exercicioId: novoId } : i))
  return { ...s, itens }
}

/** O treino conta no histórico se teve alguma série ou o HIIT. */
export const sessaoTemAlgo = (s: Sessao) => s.feitas.length > 0 || !!s.hiitFeito

export function registroDe(s: Sessao, plano: Plano, agora: number): RegistroTreino {
  const dia = diaPorId(plano, s.diaId)
  return {
    data: new Date(agora).toISOString(),
    diaId: s.diaId,
    diaIndice: dia ? plano.dias.indexOf(dia) : s.diaIndice,
    nomeDia: dia?.nome ?? 'Treino',
    tipo: dia?.tipo ?? 'forca',
    ...(s.hiitFeito ? { hiit: true } : {}),
    duracaoSeg: Math.round((agora - s.iniciadaEm) / 1000),
    feitas: s.feitas,
  }
}

/** Dia de cardio sem HIIT: a pessoa só marca que fez. */
export function registroCardio(plano: Plano, diaId: string, agora: number): RegistroTreino {
  const dia = diaPorId(plano, diaId)!
  return { data: new Date(agora).toISOString(), diaId, diaIndice: plano.dias.indexOf(dia), nomeDia: dia.nome, tipo: 'cardio', duracaoSeg: 0, feitas: [] }
}
