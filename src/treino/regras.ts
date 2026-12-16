// Regras de montagem do treino. Tudo em código, sem IA, para ser previsível e testável.
import type { Exercicio } from '../boneco/tipos'
import type { BlocoHiit, DiaTreino, ItemTreino, Nivel, Objetivo, Perfil, Plano } from './tipos'

export const IDADE_MINIMA = 18

export function idadeEm(nascimento: string, hoje: Date): number {
  const [a, m, d] = nascimento.split('-').map(Number)
  let idade = hoje.getFullYear() - a
  if (hoje.getMonth() + 1 < m || (hoje.getMonth() + 1 === m && hoje.getDate() < d)) idade--
  return idade
}

export type Avaliacao = { liberado: true } | { liberado: false; motivo: 'menor' | 'saude' }

/** Decide se o treino pode ser montado. Qualquer resposta de risco bloqueia. */
export function avaliar(perfil: Pick<Perfil, 'nascimento' | 'saude'>, hoje: Date): Avaliacao {
  if (idadeEm(perfil.nascimento, hoje) < IDADE_MINIMA) return { liberado: false, motivo: 'menor' }
  if (Object.values(perfil.saude).some(Boolean)) return { liberado: false, motivo: 'saude' }
  return { liberado: true }
}

const ORDEM_NIVEL: Record<Nivel, number> = { iniciante: 0, intermediario: 1, avancado: 2 }

/** Exercícios da biblioteca que combinam com o local, o equipamento e o nível. */
export function exerciciosPermitidos(perfil: Perfil, biblioteca: Exercicio[]): Exercicio[] {
  return biblioteca.filter((ex) =>
    ORDEM_NIVEL[ex.nivel] <= ORDEM_NIVEL[perfil.nivel] &&
    ex.equipamento.every((e) => perfil.equipamentos.includes(e)))
}

interface Prescricao { series: number; repeticoes: [number, number]; descanso: number; hiit: boolean }

const PRESCRICAO: Record<Objetivo, Prescricao> = {
  'perder-gordura': { series: 3, repeticoes: [12, 15], descanso: 45, hiit: true },
  'ganhar-massa': { series: 3, repeticoes: [8, 12], descanso: 90, hiit: false },
  definir: { series: 3, repeticoes: [10, 12], descanso: 60, hiit: true },
  forca: { series: 4, repeticoes: [4, 6], descanso: 150, hiit: false },
  condicionamento: { series: 3, repeticoes: [12, 15], descanso: 45, hiit: true },
  saude: { series: 2, repeticoes: [10, 12], descanso: 60, hiit: false },
}

export const TEXTO_OBJETIVO: Record<Objetivo, string> = {
  'perder-gordura': 'perder gordura',
  'ganhar-massa': 'ganhar massa',
  definir: 'definir',
  forca: 'ganhar força',
  condicionamento: 'melhorar o condicionamento',
  saude: 'cuidar da saúde',
}

export const TEXTO_NIVEL: Record<Nivel, string> = {
  iniciante: 'iniciante',
  intermediario: 'intermediário',
  avancado: 'avançado',
}

/** Séries, repetições e descanso conforme objetivo e nível. Iniciantes começam com menos. */
export function prescricao(objetivo: Objetivo, nivel: Nivel): Prescricao {
  const base = PRESCRICAO[objetivo]
  if (nivel !== 'iniciante') return { ...base }
  return {
    series: Math.max(2, base.series - 1),
    // Força para iniciantes: mais repetições com menos peso, até aprender o movimento.
    repeticoes: objetivo === 'forca' ? [8, 10] : base.repeticoes,
    descanso: objetivo === 'forca' ? 120 : base.descanso + 15,
    hiit: base.hiit,
  }
}

const SEGUNDOS_POR_NIVEL: Record<Nivel, number> = { iniciante: 20, intermediario: 30, avancado: 45 }
const SEGUNDOS_POR_REPETICAO = 3.5
const TROCA_DE_EXERCICIO = 60

/** Tempo estimado de um item, em segundos. */
export function duracaoItem(item: ItemTreino): number {
  const execucao = item.segundos ?? (item.repeticoes ? item.repeticoes[1] * SEGUNDOS_POR_REPETICAO : 30)
  return item.series * execucao + (item.series - 1) * item.descanso + TROCA_DE_EXERCICIO
}

export function duracaoHiit(h: BlocoHiit): number {
  return h.preparo + h.rodadas * (h.esforco + h.descanso)
}

export function duracaoDia(itens: ItemTreino[], hiit?: BlocoHiit): number {
  return itens.reduce((s, i) => s + duracaoItem(i), 0) + (hiit ? duracaoHiit(hiit) + TROCA_DE_EXERCICIO : 0)
}

const HIIT_POR_NIVEL: Record<Nivel, Omit<BlocoHiit, 'exercicioId'>> = {
  iniciante: { preparo: 10, esforco: 20, descanso: 40, rodadas: 6 },
  intermediario: { preparo: 10, esforco: 30, descanso: 30, rodadas: 8 },
  avancado: { preparo: 10, esforco: 40, descanso: 20, rodadas: 8 },
}

export const ORIENTACAO_CARGA = 'Escolha um peso que permita terminar com cerca de 2 repetições sobrando.'

function item(ex: Exercicio, p: Prescricao, nivel: Nivel): ItemTreino {
  if (ex.medida === 'segundos') return { exercicioId: ex.id, series: p.series, segundos: SEGUNDOS_POR_NIVEL[nivel], descanso: Math.min(p.descanso, 60) }
  return { exercicioId: ex.id, series: p.series, repeticoes: p.repeticoes, descanso: p.descanso }
}

const LETRAS = 'ABCDEF'
const TEXTO_CARDIO: Record<string, string> = {
  esteira: 'na esteira', parque: 'no parque', bicicleta: 'de bicicleta', natacao: 'nadando', corda: 'pulando corda',
}

function listaComE(itens: string[]) {
  return itens.length <= 1 ? itens.join('') : `${itens.slice(0, -1).join(', ')} ou ${itens[itens.length - 1]}`
}

export function montarPlano(perfil: Perfil, biblioteca: Exercicio[], hoje = new Date()): Plano {
  const aval = avaliar(perfil, hoje)
  if (!aval.liberado) throw new Error('Treino não liberado para este perfil')
  const p = prescricao(perfil.objetivo, perfil.nivel)
  const permitidos = exerciciosPermitidos(perfil, biblioteca)
  const doGrupo = (g: Exercicio['grupo']) => permitidos.filter((e) => e.grupo === g)
  const grupos = {
    inferior: doGrupo('inferior'),
    empurrar: doGrupo('empurrar'),
    puxar: doGrupo('puxar'),
    core: doGrupo('core'),
  }
  // O HIIT usa um exercício de cardio sem aparelho, que dá para fazer em qualquer lugar.
  const exercicioHiit = doGrupo('cardio').find((e) => e.equipamento.length === 0)
  const orcamento = perfil.minutosPorTreino * 60
  const dias: DiaTreino[] = []
  const usados: string[][] = []

  for (let d = 0; d < perfil.diasPorSemana; d++) {
    const escolher = (lista: Exercicio[], deslocamento = 0) => (lista.length ? lista[(d + deslocamento) % lista.length] : undefined)
    // Ordem de prioridade: corpo inteiro primeiro, depois um segundo exercício dos grupos maiores.
    const candidatos = [
      escolher(grupos.inferior), escolher(grupos.empurrar), escolher(grupos.puxar), escolher(grupos.core),
      escolher(grupos.empurrar, 1), escolher(grupos.inferior, 1), escolher(grupos.puxar, 1),
    ].filter((e): e is Exercicio => !!e)
    const unicos = candidatos.filter((e, i) => candidatos.findIndex((x) => x.id === e.id) === i)

    let itens: ItemTreino[] = []
    for (const ex of unicos) {
      const novo = item(ex, p, perfil.nivel)
      if (duracaoDia([...itens, novo]) <= orcamento) itens.push(novo)
    }
    // Pouco tempo: reduz as séries e mantém pelo menos dois exercícios.
    if (itens.length < 2) {
      itens = unicos.slice(0, 2).map((ex) => ({ ...item(ex, p, perfil.nivel), series: 2 }))
      while (itens.length > 1 && duracaoDia(itens) > orcamento) itens.pop()
      if (duracaoDia(itens) > orcamento) itens = itens.map((i) => ({ ...i, series: 1 }))
    }

    let hiit: BlocoHiit | undefined
    if (p.hiit && exercicioHiit) {
      const bloco = { exercicioId: exercicioHiit.id, ...HIIT_POR_NIVEL[perfil.nivel] }
      if (duracaoDia(itens, bloco) <= orcamento) hiit = bloco
      else {
        const curto = { ...bloco, rodadas: 4 }
        if (duracaoDia(itens, curto) <= orcamento) hiit = curto
      }
    }

    dias.push({
      nome: `Treino ${LETRAS[d]}`,
      itens,
      hiit,
      minutosEstimados: Math.ceil(duracaoDia(itens, hiit) / 60),
    })
    usados.push(itens.map((i) => i.exercicioId))
  }

  const todos = usados.flat()
  const avisoRepeticao = new Set(todos).size < todos.length

  const nExercicios = Math.max(...dias.map((d) => d.itens.length))
  const temHiit = dias.some((d) => d.hiit)
  const motivo =
    `Como você quer ${TEXTO_OBJETIVO[perfil.objetivo]} e está no nível ${TEXTO_NIVEL[perfil.nivel]}, ` +
    `cada treino tem até ${nExercicios} exercícios de corpo inteiro, com ${p.series} séries de ` +
    `${p.repeticoes[0]} a ${p.repeticoes[1]} repetições e ${p.descanso} segundos de descanso` +
    `${temHiit ? ', mais um HIIT curto no final' : ''}, para caber em ${perfil.minutosPorTreino} minutos.`

  let cardio: string | undefined
  if (perfil.cardioMinutosSemana > 0) {
    const onde = perfil.cardioOnde.map((o) => TEXTO_CARDIO[o])
    cardio = `Cardio: ${perfil.cardioMinutosSemana} minutos por semana${onde.length ? `, ${listaComE(onde)}` : ''}, em dias separados ou depois do treino.`
  }

  return { criadoEm: hoje.toISOString(), dias, motivo, avisoRepeticao, cardio }
}

/** Alternativas compatíveis para trocar um exercício durante o treino. */
export function alternativasPara(exercicioId: string, perfil: Perfil, biblioteca: Exercicio[], jaNoDia: string[]): Exercicio[] {
  const ex = biblioteca.find((e) => e.id === exercicioId)
  if (!ex) return []
  const permitidos = exerciciosPermitidos(perfil, biblioteca).filter((e) => e.id !== ex.id && !jaNoDia.includes(e.id))
  const indicadas = permitidos.filter((e) => ex.alternativas.includes(e.id))
  const mesmoGrupo = permitidos.filter((e) => e.grupo === ex.grupo && !indicadas.includes(e))
  // Só troca por outro com a mesma medida (repetições ou tempo), para manter as séries do plano.
  return [...indicadas, ...mesmoGrupo].filter((e) => e.medida === ex.medida)
}
