// Montador de treino: funções puras que mudam um plano feito pela pessoa. A tela só chama estas funções.
import type { ExercicioBase } from '../boneco/tipos'
import { DIA_CARDIO, MONTADOR, NOMES_DIAS, TEMPO } from './config'
import { duracaoDia, itemPadrao, montarPlano, opcoesDeCardio } from './regras'
import { infoTipo } from './tiposTreino'
import type { DiaTreino, FocoForca, ItemTreino, Perfil, Plano, TipoTreino } from './tipos'

export type TipoDiaMontador = 'treino' | 'cardio' | 'descanso'

const LETRAS = 'ABCDEFG'

/** Id novo de dia, que não se repete no plano. O histórico aponta para ele. */
export function novoIdDia(plano: Plano): string {
  const usados = new Set(plano.dias.map((d) => d.id))
  let k = plano.dias.length + 1
  while (usados.has(`d${k}`)) k++
  return `d${k}`
}

export function planoVazio(id: string, agora = new Date()): Plano {
  return {
    id, origem: 'proprio', nomeTreino: 'Meu treino', versao: 0, criadoEm: agora.toISOString(),
    dias: [], motivo: 'Treino montado por você.', textoTempo: '', avisos: [], avisoRepeticao: false,
  }
}

/** Cópia do plano como treino da pessoa: o Malhaí não refaz mais. */
export function comoProprio(plano: Plano, id: string, nome?: string): Plano {
  return { ...structuredClone(plano), id, origem: 'proprio', nomeTreino: nome ?? plano.nomeTreino ?? 'Meu treino', avisos: [], avisoRepeticao: false }
}

/** Modelo pronto, a partir de um tipo de treino, para a pessoa editar. */
export function modelo(tipo: TipoTreino, perfil: Perfil, biblioteca: ExercicioBase[], id: string, hoje = new Date()): Plano {
  const base = montarPlano(perfil, biblioteca, hoje, { tipo, modelo: true })
  return comoProprio(base, id, infoTipo(tipo).nome)
}

/** Tipo do dia da semana no plano. */
export function tipoDoDia(plano: Plano, diaSemana: number): TipoDiaMontador {
  const d = plano.dias.find((x) => x.diaSemana === diaSemana)
  return !d ? 'descanso' : d.tipo === 'forca' ? 'treino' : 'cardio'
}

function nomePadrao(plano: Plano, tipo: TipoDiaMontador): string {
  if (tipo === 'cardio') return 'Cardio'
  const usados = new Set(plano.dias.map((d) => d.nome))
  for (const l of LETRAS) if (!usados.has(`Treino ${l}`)) return `Treino ${l}`
  return 'Treino'
}

/** Muda o tipo de um dia da semana. Virar descanso tira o dia; o histórico continua com o id antigo. */
export function definirTipoDia(plano: Plano, diaSemana: number, tipo: TipoDiaMontador, perfil?: Pick<Perfil, 'nivel' | 'equipamentos' | 'cardioOnde'>): Plano {
  const atual = plano.dias.find((d) => d.diaSemana === diaSemana)
  let dias = plano.dias.filter((d) => d.diaSemana !== diaSemana)
  if (tipo !== 'descanso') {
    const cardio = tipo === 'cardio'
    const novo: DiaTreino = {
      id: atual?.id ?? novoIdDia(plano),
      nome: atual && (atual.tipo === 'forca') === !cardio ? atual.nome : nomePadrao(plano, tipo),
      tipo: cardio ? 'cardio' : 'forca',
      foco: cardio ? 'cardio' : (atual?.tipo === 'forca' ? atual.foco : 'livre'),
      diaSemana,
      itens: cardio ? [] : atual?.tipo === 'forca' ? atual.itens : [],
      aquecimento: cardio ? 0 : TEMPO.aquecimentoMinutos,
      minutosEstimados: 0,
      ...(cardio ? { atividade: textoCardio(perfil, DIA_CARDIO.minutos[perfil?.nivel ?? 'iniciante']) } : {}),
    }
    dias = [...dias, novo]
  }
  return { ...plano, dias: dias.sort((a, b) => a.diaSemana - b.diaSemana) }
}

/** Texto padrão de um dia de cardio, com o que a pessoa tem. */
export function textoCardio(perfil: Pick<Perfil, 'nivel' | 'equipamentos' | 'cardioOnde'> | undefined, minutos: number): string {
  const op = perfil ? opcoesDeCardio(perfil) : ['caminhada']
  return `${minutos} minutos de cardio (${op.join(', ')}), ${DIA_CARDIO.ritmo}.`
}

function mudarDia(plano: Plano, diaId: string, f: (d: DiaTreino) => DiaTreino): Plano {
  return { ...plano, dias: plano.dias.map((d) => (d.id === diaId ? f(d) : d)) }
}

export const renomearDia = (plano: Plano, diaId: string, nome: string) => mudarDia(plano, diaId, (d) => ({ ...d, nome }))

export function definirFoco(plano: Plano, diaId: string, foco: FocoForca): Plano {
  return mudarDia(plano, diaId, (d) => ({ ...d, foco }))
}

export function adicionarItens(plano: Plano, diaId: string, exercicios: ExercicioBase[], perfil: Pick<Perfil, 'objetivo' | 'nivel'>): Plano {
  return mudarDia(plano, diaId, (d) => ({
    ...d,
    itens: [...d.itens, ...exercicios.map((e) => itemPadrao(e, perfil))].slice(0, MONTADOR.maxExercicios),
  }))
}

export function removerItem(plano: Plano, diaId: string, k: number): Plano {
  return mudarDia(plano, diaId, (d) => {
    const itens = d.itens.filter((_, i) => i !== k)
    // O anterior perde a dupla se o par dele saiu.
    if (k > 0 && itens[k - 1]?.conjugado && k - 1 === itens.length - 1) itens[k - 1] = { ...itens[k - 1], conjugado: undefined }
    return { ...d, itens }
  })
}

export function duplicarItem(plano: Plano, diaId: string, k: number): Plano {
  return mudarDia(plano, diaId, (d) => {
    if (d.itens.length >= MONTADOR.maxExercicios) return d
    const itens = [...d.itens]
    itens.splice(k + 1, 0, { ...d.itens[k], conjugado: undefined })
    return { ...d, itens }
  })
}

/** Move um exercício de uma posição para outra (arrastar ou botões subir e descer). */
export function moverItem(plano: Plano, diaId: string, de: number, para: number): Plano {
  return mudarDia(plano, diaId, (d) => {
    if (para < 0 || para >= d.itens.length || de === para) return d
    const itens = [...d.itens]
    const [x] = itens.splice(de, 1)
    itens.splice(para, 0, x)
    // Duplas que se desfizeram com a mudança perdem a marca.
    return { ...d, itens: itens.map((i, j) => (i.conjugado && j === itens.length - 1 ? { ...i, conjugado: undefined } : i)) }
  })
}

export function atualizarItem(plano: Plano, diaId: string, k: number, mudanca: Partial<ItemTreino>): Plano {
  return mudarDia(plano, diaId, (d) => ({ ...d, itens: d.itens.map((i, j) => (j === k ? { ...i, ...mudanca } : i)) }))
}

/**
 * Liga ou desliga o bi-set do exercício com o próximo. No bi-set, os dois têm o mesmo número de séries
 * e o descanso fica só no fim da dupla.
 */
export function alternarDupla(plano: Plano, diaId: string, k: number): Plano {
  return mudarDia(plano, diaId, (d) => {
    if (k >= d.itens.length - 1) return d
    const itens = [...d.itens]
    const ligar = !itens[k].conjugado
    // Um exercício só entra em uma dupla.
    if (ligar && (itens[k - 1]?.conjugado || itens[k + 1].conjugado)) return d
    itens[k] = { ...itens[k], conjugado: ligar || undefined }
    if (ligar) itens[k + 1] = { ...itens[k + 1], series: itens[k].series }
    return { ...d, itens }
  })
}

/** Copia os exercícios de um dia para outro dia da semana (que vira treino, se não for). */
export function copiarDia(plano: Plano, deId: string, paraDiaSemana: number): Plano {
  const de = plano.dias.find((d) => d.id === deId)
  if (!de) return plano
  let p = plano
  if (tipoDoDia(p, paraDiaSemana) !== (de.tipo === 'forca' ? 'treino' : 'cardio')) p = definirTipoDia(p, paraDiaSemana, de.tipo === 'forca' ? 'treino' : 'cardio')
  const alvo = p.dias.find((d) => d.diaSemana === paraDiaSemana)!
  return mudarDia(p, alvo.id, (d) => ({ ...d, itens: de.itens.map((i) => ({ ...i })), foco: de.foco, atividade: de.atividade, hiit: de.hiit }))
}

/** Tempo e total de séries de um dia, para o rodapé. */
export function resumoDia(dia: DiaTreino, unilaterais: Set<string>): { minutos: number; series: number } {
  if (dia.tipo !== 'forca' && !dia.itens.length && !dia.hiit) {
    const m = /^(\d+) minutos/.exec(dia.atividade ?? '')
    return { minutos: m ? Number(m[1]) : DIA_CARDIO.minutos.iniciante, series: 0 }
  }
  return {
    minutos: Math.ceil(duracaoDia(dia.itens, dia.hiit, dia.aquecimento, unilaterais) / 60),
    series: dia.itens.reduce((t, i) => t + i.series, 0),
  }
}

/** Recalcula o tempo de cada dia e os textos do plano. */
export function recalcular(plano: Plano, unilaterais: Set<string>): Plano {
  const dias = plano.dias.map((d) => ({ ...d, minutosEstimados: resumoDia(d, unilaterais).minutos }))
  const forca = dias.filter((d) => d.tipo === 'forca').map((d) => d.minutosEstimados)
  const textoTempo = forca.length
    ? `Cada treino leva cerca de ${Math.min(...forca) === Math.max(...forca) ? forca[0] : `${Math.min(...forca)} a ${Math.max(...forca)}`} minutos, com o aquecimento.`
    : ''
  return { ...plano, dias, textoTempo }
}

/**
 * O que impede salvar o treino como ativo. Só bloqueia o que não dá para fazer:
 * dia de treino vazio e números fora dos limites. Opinião não bloqueia.
 */
export function errosDoPlano(plano: Plano): string[] {
  const erros: string[] = []
  const dentro = (v: number | undefined, [a, b]: [number, number]) => v !== undefined && v >= a && v <= b
  if (!plano.dias.length) erros.push('Escolha pelo menos um dia de treino ou de cardio.')
  for (const d of plano.dias) {
    const nome = `${d.nome} (${NOMES_DIAS[d.diaSemana]})`
    if (d.tipo === 'forca' && !d.itens.length) erros.push(`${nome} está vazio. Adicione um exercício ou mude o dia para descanso.`)
    if (d.itens.length > MONTADOR.maxExercicios) erros.push(`${nome} passa de ${MONTADOR.maxExercicios} exercícios.`)
    d.itens.forEach((i, k) => {
      const qual = `${nome}, exercício ${k + 1}`
      if (!dentro(i.series, MONTADOR.series)) erros.push(`${qual}: séries de ${MONTADOR.series[0]} a ${MONTADOR.series[1]}.`)
      if (i.repeticoes && !(dentro(i.repeticoes[0], MONTADOR.repeticoes) && dentro(i.repeticoes[1], MONTADOR.repeticoes) && i.repeticoes[0] <= i.repeticoes[1]))
        erros.push(`${qual}: repetições de ${MONTADOR.repeticoes[0]} a ${MONTADOR.repeticoes[1]}.`)
      if (i.segundos !== undefined && !dentro(i.segundos, MONTADOR.segundos)) erros.push(`${qual}: tempo de ${MONTADOR.segundos[0]} a ${MONTADOR.segundos[1]} segundos.`)
      if (!dentro(i.descanso, MONTADOR.descanso)) erros.push(`${qual}: descanso de ${MONTADOR.descanso[0]} a ${MONTADOR.descanso[1]} segundos.`)
    })
  }
  return erros
}
