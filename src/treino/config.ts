// Limites das regras de treino, todos num lugar só.
// É uma proposta conservadora e será revisada por um profissional de Educação Física.
import type { Nivel, Objetivo, TipoTreino } from './tipos'

/** Sobe quando as regras mudam: planos salvos com outra versão são refeitos com aviso. */
export const VERSAO_REGRAS = 4

/** Versão das perguntas de saúde. Suba quando mudar uma pergunta: a triagem antiga continua válida, mas fica registrada. */
export const VERSAO_TRIAGEM = 1

export const IDADE_MINIMA = 18

/** Dias de força por semana e como eles se distribuem. */
export const FORCA = {
  maxDias: { iniciante: 3, intermediario: 4, avancado: 5 } as Record<Nivel, number>,
  /** Única exceção: o avançado faz 6 dias de força no A/B/Pernas duas vezes. */
  maxDiasAbcDuasVezes: 6,
  /** Iniciante nunca faz força em dias seguidos. */
  permiteDiasSeguidos: { iniciante: false, intermediario: true, avancado: true } as Record<Nivel, boolean>,
  /** A partir de quantos dias de força o treino é dividido em superior e inferior. */
  diasParaDividir: 4,
  /** Máximo de exercícios em um dia de força. */
  maxExercicios: { iniciante: 5, intermediario: 6, avancado: 7 } as Record<Nivel, number>,
}

/**
 * Em que dias da semana os treinos caem, conforme quantos dias a pessoa escolheu.
 * 0 = segunda, 6 = domingo. Domingo fica livre para a semana sempre fechar com descanso.
 */
export const DIAS_DA_SEMANA: Record<number, number[]> = {
  2: [0, 3],
  3: [0, 2, 4],
  4: [0, 2, 4, 5],
  5: [0, 1, 2, 3, 4],
  6: [0, 1, 2, 3, 4, 5],
}

export const NOMES_DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']
export const NOMES_DIAS_CURTOS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

/** Séries, repetições (com carga) e descanso por objetivo. */
export const PRESCRICAO: Record<Objetivo, { series: number; repeticoes: [number, number]; descanso: number; hiit: boolean }> = {
  'perder-gordura': { series: 3, repeticoes: [12, 15], descanso: 45, hiit: true },
  'ganhar-massa': { series: 3, repeticoes: [8, 12], descanso: 90, hiit: false },
  definir: { series: 3, repeticoes: [10, 12], descanso: 60, hiit: true },
  forca: { series: 4, repeticoes: [4, 6], descanso: 150, hiit: false },
  condicionamento: { series: 3, repeticoes: [12, 15], descanso: 45, hiit: true },
  saude: { series: 2, repeticoes: [10, 12], descanso: 60, hiit: false },
}

/** Iniciante: uma série a menos (mínimo 2) e mais descanso. */
export const AJUSTE_INICIANTE = {
  seriesAMenos: 1,
  seriesMinimas: 2,
  descansoExtra: 15,
  /** Força para iniciante: mais repetições com menos peso, até aprender o movimento. */
  forca: { repeticoes: [8, 10] as [number, number], descanso: 120 },
}

/** Exercícios com peso do corpo têm faixa própria, diferente dos exercícios com carga. */
export const REPETICOES_PESO_DO_CORPO: Record<Nivel, [number, number]> = {
  iniciante: [5, 10],
  intermediario: [8, 15],
  avancado: [10, 20],
}
export const ORIENTACAO_PESO_DO_CORPO = 'Pare quando sentir que faria só mais 2.'
export const ORIENTACAO_CARGA = 'Escolha um peso que permita terminar com cerca de 2 repetições sobrando.'

/** Exercícios por tempo (prancha): segundos por série e descanso máximo. */
export const SEGUNDOS_POR_NIVEL: Record<Nivel, number> = { iniciante: 20, intermediario: 30, avancado: 45 }
export const DESCANSO_MAX_POR_TEMPO = 60

export const HIIT = {
  /** Quantas vezes por semana, no máximo. Nunca em dias seguidos. */
  maxPorSemana: { iniciante: 1, intermediario: 2, avancado: 2 } as Record<Nivel, number>,
  /** Iniciante só faz a versão sem saltos. */
  soBaixoImpacto: { iniciante: true, intermediario: false, avancado: false } as Record<Nivel, boolean>,
  blocos: {
    iniciante: { preparo: 10, esforco: 20, descanso: 40, rodadas: 6 },
    intermediario: { preparo: 10, esforco: 30, descanso: 30, rodadas: 8 },
    avancado: { preparo: 10, esforco: 40, descanso: 20, rodadas: 8 },
  } as Record<Nivel, { preparo: number; esforco: number; descanso: number; rodadas: number }>,
  /** Se não couber no tempo, tenta com menos rodadas. */
  rodadasReduzidas: 4,
}

/** Estimativa de tempo. */
export const TEMPO = {
  segundosPorRepeticao: 3.5,
  /** Ajustar o aparelho e trocar de exercício. */
  trocaDeExercicio: 60,
  aquecimentoMinutos: 5,
  /** Abaixo desta fração do tempo escolhido, o texto avisa que o treino é mais curto. */
  fracaoParaAvisar: 0.8,
}

export const AQUECIMENTO = [
  'Marcha no lugar, 1 minuto.',
  'Giros de braço para a frente e para trás, 1 minuto.',
  'Agachamento sem peso, devagar, 1 minuto.',
  'Passo lateral abrindo os braços, 1 minuto.',
  'O primeiro exercício do treino com pouco peso, 1 minuto.',
]

/** Iniciante com tempo sobrando: caminhada leve opcional no fim, sem mais séries. */
export const CAMINHADA_FINAL = {
  minutosMinimosDoTreino: 45,
  minimo: 5,
  maximo: 15,
}

/** Dias de cardio: completam a semana nos tipos com cardio e quando a pessoa escolhe mais dias do que o limite de força. */
export const DIA_CARDIO = {
  minutos: { iniciante: 20, intermediario: 30, avancado: 30 } as Record<Nivel, number>,
  ritmo: 'em ritmo moderado, em que ainda dá para falar frases curtas',
}

/**
 * Tipo de treino recomendado por nível e dias por semana.
 * "cardio" diz quantos dos dias são de cardio; os outros são de força.
 */
export const RECOMENDACAO: Record<Nivel, Record<number, { tipo: TipoTreino; cardio: number }>> = {
  iniciante: {
    2: { tipo: 'corpo-inteiro', cardio: 0 }, 3: { tipo: 'corpo-inteiro', cardio: 0 },
    4: { tipo: 'corpo-inteiro-cardio', cardio: 1 }, 5: { tipo: 'corpo-inteiro-cardio', cardio: 2 }, 6: { tipo: 'corpo-inteiro-cardio', cardio: 3 },
  },
  intermediario: {
    2: { tipo: 'corpo-inteiro', cardio: 0 }, 3: { tipo: 'corpo-inteiro', cardio: 0 },
    4: { tipo: 'superior-inferior', cardio: 0 }, 5: { tipo: 'superior-inferior', cardio: 1 }, 6: { tipo: 'superior-inferior', cardio: 2 },
  },
  avancado: {
    2: { tipo: 'corpo-inteiro', cardio: 0 }, 3: { tipo: 'corpo-inteiro', cardio: 0 },
    4: { tipo: 'superior-inferior', cardio: 0 }, 5: { tipo: 'ppl-ul', cardio: 0 }, 6: { tipo: 'abc', cardio: 0 },
  },
}
/** Objetivos que trocam um dia de força por cardio, com 4 dias ou mais, se sobrarem pelo menos 3 de força. */
export const OBJETIVOS_COM_MAIS_CARDIO: Objetivo[] = ['perder-gordura', 'condicionamento']
export const MIN_FORCA_DEPOIS_DA_TROCA = 3

/** Limites do montador: só o que quebra o treino. */
export const MONTADOR = {
  series: [1, 10] as [number, number],
  repeticoes: [1, 50] as [number, number],
  segundos: [5, 600] as [number, number],
  descanso: [0, 600] as [number, number],
  maxExercicios: 15,
  maxTreinosSalvos: 5,
}

/** Referências da "Ajuda do Malhaí" (séries por músculo na semana: 1 no principal, 0,5 no secundário). */
export const AJUDA = {
  seriesBomComeco: [4, 9] as [number, number],
  seriesMetaMassa: 10,
  seriesAvisoRecuperacao: 20,
  /** Séries de um músculo, num dia, para chamar de "muitas" quando se repetem no dia seguinte. */
  seriesMuitasNoDia: 6,
  /** Tempo estimado acima disto (em relação ao que a pessoa disse ter) merece aviso. */
  fracaoTempoAcima: 1.2,
  maxObservacoes: 3,
}
