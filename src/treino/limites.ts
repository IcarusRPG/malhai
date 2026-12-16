// Limites das regras de treino em frases curtas, para o profissional revisar.
// Lidos de config.ts: se um número muda lá, muda aqui também.
import {
  AJUSTE_INICIANTE, DESCANSO_MAX_POR_TEMPO, DIA_LEVE, DIAS_DA_SEMANA, FORCA, HIIT, IDADE_MINIMA, NOMES_DIAS, PRESCRICAO,
  REPETICOES_PESO_DO_CORPO, SEGUNDOS_POR_NIVEL, TEMPO, VERSAO_REGRAS,
} from './config'
import type { Nivel, Objetivo } from './tipos'

const NIVEIS: [Nivel, string][] = [['iniciante', 'Iniciante'], ['intermediario', 'Intermediário'], ['avancado', 'Avançado']]
const OBJETIVOS: [Objetivo, string][] = [
  ['perder-gordura', 'Perder gordura'], ['ganhar-massa', 'Ganhar massa'], ['definir', 'Definir'],
  ['forca', 'Ganhar força'], ['condicionamento', 'Condicionamento'], ['saude', 'Cuidar da saúde'],
]

export interface GrupoLimites { id: string; titulo: string; itens: string[] }

export const VERSAO_LIMITES = VERSAO_REGRAS

export const LIMITES: GrupoLimites[] = [
  {
    id: 'idade-saude', titulo: 'Idade e saúde',
    itens: [
      `Menores de ${IDADE_MINIMA} anos não recebem treino.`,
      'Qualquer "sim" na triagem de saúde bloqueia o treino e orienta procurar um médico.',
    ],
  },
  {
    id: 'dias-forca', titulo: 'Dias de força',
    itens: [
      ...NIVEIS.map(([n, nome]) => `${nome}: até ${FORCA.maxDias[n]} dias de força por semana${FORCA.permiteDiasSeguidos[n] ? '' : ', nunca em dias seguidos'}.`),
      `A partir de ${FORCA.diasParaDividir} dias de força, o treino é dividido em superior e inferior.`,
      `Dias que passam do limite viram dias leves de ${DIA_LEVE.minutos} minutos: ${DIA_LEVE.texto.toLowerCase()}`,
      ...Object.entries(DIAS_DA_SEMANA).map(([n, dias]) => `${n} dias na semana: ${dias.map((d) => NOMES_DIAS[d]).join(', ')}.`),
    ],
  },
  {
    id: 'exercicios', titulo: 'Exercícios por dia',
    itens: NIVEIS.map(([n, nome]) => `${nome}: até ${FORCA.maxExercicios[n]} exercícios no dia de força.`),
  },
  {
    id: 'prescricao', titulo: 'Séries, repetições e descanso (com carga)',
    itens: [
      ...OBJETIVOS.map(([o, nome]) => {
        const p = PRESCRICAO[o]
        return `${nome}: ${p.series} séries de ${p.repeticoes[0]} a ${p.repeticoes[1]}, ${p.descanso} s de descanso${p.hiit ? ', com HIIT' : ''}.`
      }),
      `Iniciante: ${AJUSTE_INICIANTE.seriesAMenos} série a menos (mínimo ${AJUSTE_INICIANTE.seriesMinimas}) e ${AJUSTE_INICIANTE.descansoExtra} s a mais de descanso.`,
      `Iniciante com objetivo de força: ${AJUSTE_INICIANTE.forca.repeticoes[0]} a ${AJUSTE_INICIANTE.forca.repeticoes[1]} repetições e ${AJUSTE_INICIANTE.forca.descanso} s de descanso.`,
    ],
  },
  {
    id: 'peso-do-corpo', titulo: 'Exercícios com o peso do corpo e por tempo',
    itens: [
      ...NIVEIS.map(([n, nome]) => `${nome}: ${REPETICOES_PESO_DO_CORPO[n][0]} a ${REPETICOES_PESO_DO_CORPO[n][1]} repetições.`),
      ...NIVEIS.map(([n, nome]) => `${nome}: ${SEGUNDOS_POR_NIVEL[n]} s por série nos exercícios por tempo.`),
      `Descanso máximo nos exercícios por tempo: ${DESCANSO_MAX_POR_TEMPO} s.`,
    ],
  },
  {
    id: 'hiit', titulo: 'HIIT',
    itens: [
      ...NIVEIS.map(([n, nome]) => {
        const b = HIIT.blocos[n]
        return `${nome}: até ${HIIT.maxPorSemana[n]} por semana, ${b.rodadas} rodadas de ${b.esforco} s de esforço e ${b.descanso} s de descanso${HIIT.soBaixoImpacto[n] ? ', só sem saltos' : ''}.`
      }),
      'Nunca em dias seguidos.',
      `Se não couber no tempo, cai para ${HIIT.rodadasReduzidas} rodadas.`,
    ],
  },
  {
    id: 'tempo', titulo: 'Tempo do treino',
    itens: [
      `Aquecimento de ${TEMPO.aquecimentoMinutos} minutos antes da força.`,
      `Cada repetição conta ${TEMPO.segundosPorRepeticao} s e cada troca de exercício ${TEMPO.trocaDeExercicio} s.`,
      `Se o treino ficar abaixo de ${Math.round(TEMPO.fracaoParaAvisar * 100)}% do tempo escolhido, o app avisa que ele é mais curto.`,
    ],
  },
]
