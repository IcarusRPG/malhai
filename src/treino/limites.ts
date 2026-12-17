// Limites das regras de treino em frases curtas, para o profissional revisar.
// Lidos de config.ts: se um número muda lá, muda aqui também.
import {
  AJUDA, AJUSTE_INICIANTE, DESCANSO_MAX_POR_TEMPO, DIA_CARDIO, DIAS_DA_SEMANA, FORCA, HIIT, IDADE_MINIMA, MIN_FORCA_DEPOIS_DA_TROCA, MONTADOR,
  NOMES_DIAS, OBJETIVOS_COM_MAIS_CARDIO, PRESCRICAO, RECOMENDACAO, REPETICOES_PESO_DO_CORPO, SEGUNDOS_POR_NIVEL, TEMPO, VERSAO_REGRAS,
} from './config'
import { infoTipo } from './tiposTreino'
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
      `Única exceção: o avançado faz ${FORCA.maxDiasAbcDuasVezes} dias de força no A/B/Pernas duas vezes.`,
      'O treino de corpo inteiro nunca cai em dias seguidos.',
      `Os outros dias são de cardio: ${NIVEIS.map(([n, nome]) => `${nome.toLowerCase()} ${DIA_CARDIO.minutos[n]} minutos`).join(', ')}, ${DIA_CARDIO.ritmo}. Usa esteira, bicicleta, elíptico, remo, corrida ou caminhada, conforme o que a pessoa tem.`,
      ...Object.entries(DIAS_DA_SEMANA).map(([n, dias]) => `${n} dias na semana: ${dias.map((d) => NOMES_DIAS[d]).join(', ')}.`),
    ],
  },
  {
    id: 'tipos', titulo: 'Tipo de treino recomendado',
    itens: [
      ...NIVEIS.map(([n, nome]) => `${nome}: ${Object.entries(RECOMENDACAO[n]).map(([d, r]) => `${d} dias, ${infoTipo(r.tipo).nome.toLowerCase()}${r.cardio ? ` com ${r.cardio} de cardio` : ''}`).join('; ')}.`),
      `${OBJETIVOS.filter(([o]) => OBJETIVOS_COM_MAIS_CARDIO.includes(o)).map(([, nome]) => nome).join(' e ')}: com 4 dias ou mais, um dia de força vira cardio, se sobrarem pelo menos ${MIN_FORCA_DEPOIS_DA_TROCA} de força.`,
      'O Malhaí não monta A/B/Pernas, um grupo por dia nem superior e inferior para iniciantes. A pessoa pode montar o próprio.',
      'A/B/Pernas com superior e inferior e um grupo por dia: o Malhaí monta só para avançados.',
    ],
  },
  {
    id: 'exercicios', titulo: 'Exercícios por dia',
    itens: [
      ...NIVEIS.map(([n, nome]) => `${nome}: até ${FORCA.maxExercicios[n]} exercícios no dia de força.`),
      'A escolha é pelo padrão de movimento: joelho, quadril, empurrar e puxar.',
      'Todo treino de corpo inteiro tem um principal de cada. O quinto é core ou complementar.',
      'Todo dia inferior tem joelho e quadril. Todo dia superior tem empurrar e puxar.',
      'Dois principais do mesmo padrão no dia só depois que os outros entraram.',
      'Com 3 dias de corpo inteiro, peito em pelo menos 2. O outro pode ser ombro.',
      'Um principal não se repete em dias seguidos de força se houver outro compatível.',
      'Entre opções equivalentes: a adequada ao nível, a menos usada na semana, a favorita da pessoa.',
    ],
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
  {
    id: 'montador', titulo: 'Treino montado pela pessoa',
    itens: [
      `Limites: ${MONTADOR.series[0]} a ${MONTADOR.series[1]} séries, ${MONTADOR.repeticoes[0]} a ${MONTADOR.repeticoes[1]} repetições, ${MONTADOR.segundos[0]} a ${MONTADOR.segundos[1]} segundos e até ${MONTADOR.maxExercicios} exercícios no dia.`,
      'O app só bloqueia dia sem exercício e número fora do limite. O resto é aviso.',
      `Até ${MONTADOR.maxTreinosSalvos} treinos salvos, com um ativo.`,
    ],
  },
  {
    id: 'ajuda', titulo: 'Ajuda do Malhaí no montador',
    itens: [
      'Confere se peito, costas, quadríceps, posterior de coxa, glúteos, ombros e core estão na semana.',
      'Grupo treinado uma vez só: diz que duas costuma ser melhor, sem tratar como erro.',
      `Séries por músculo na semana (1 no principal, 0,5 no secundário): ${AJUDA.seriesBomComeco[0]} a ${AJUDA.seriesBomComeco[1]} é um bom começo, cerca de ${AJUDA.seriesMetaMassa} é meta comum para ganhar massa e acima de ${AJUDA.seriesAvisoRecuperacao} merece aviso de recuperação.`,
      `Avisa quando o mesmo músculo tem ${AJUDA.seriesMuitasNoDia} séries ou mais em dias seguidos.`,
      `Avisa quando o tempo estimado passa de ${Math.round(AJUDA.fracaoTempoAcima * 100)}% do tempo que a pessoa disse ter, e quando a semana não tem dia de descanso.`,
      `Mostra no máximo ${AJUDA.maxObservacoes} observações, da mais importante para a menos.`,
    ],
  },
]
