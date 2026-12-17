// Ajuda do Malhaí no montador: sugestões por regra, sem internet e sem inteligência artificial.
// Nada é aplicado sozinho: a tela mostra as sugestões, a pessoa aceita uma ou todas, e dá para desfazer.
import type { ExercicioBase, Musculo, Padrao } from '../boneco/tipos'
import { AJUDA, NOMES_DIAS } from './config'
import { alternativasPara, duracaoDia, itemPadrao, montarPlano, poolDoPerfil } from './regras'
import type { DiaTreino, FocoForca, ItemTreino, Perfil, Plano, TipoTreino } from './tipos'
import { vizinhos } from './tiposTreino'

/** Grupos que a conferência acompanha, com os músculos de cada um. */
export const GRUPOS_GRANDES: { id: string; nome: string; musculos: Musculo[] }[] = [
  { id: 'peito', nome: 'peito', musculos: ['peitoral'] },
  { id: 'costas', nome: 'costas', musculos: ['dorsais', 'trapezio'] },
  { id: 'quadriceps', nome: 'quadríceps', musculos: ['quadriceps'] },
  { id: 'posterior', nome: 'posterior de coxa', musculos: ['posterior-coxa'] },
  { id: 'gluteos', nome: 'glúteos', musculos: ['gluteos'] },
  { id: 'ombros', nome: 'ombros', musculos: ['ombros'] },
  { id: 'core', nome: 'abdômen', musculos: ['core'] },
]

export type Sugestao =
  | { acao: 'adicionar'; diaId: string; item: ItemTreino; motivo: string }
  | { acao: 'substituir-dia'; diaId: string; itens: ItemTreino[]; motivo: string }
  | { acao: 'trocar'; diaId: string; indice: number; exercicioId: string; motivo: string }

/** Contexto que todas as funções usam. */
export interface Contexto {
  perfil: Perfil
  /** Exercícios que a pessoa pode usar (a biblioteca visível). */
  biblioteca: ExercicioBase[]
}

const porIdDe = (b: ExercicioBase[]) => {
  const m = new Map(b.map((e) => [e.id, e]))
  return (id: string) => m.get(id)
}

/** Séries por grupo grande: 1 para o músculo principal, 0,5 para o secundário. */
export function seriesPorGrupo(itens: ItemTreino[], biblioteca: ExercicioBase[]): Record<string, number> {
  const ex = porIdDe(biblioteca)
  const total: Record<string, number> = Object.fromEntries(GRUPOS_GRANDES.map((g) => [g.id, 0]))
  for (const i of itens) {
    const e = ex(i.exercicioId)
    if (!e) continue
    for (const g of GRUPOS_GRANDES) {
      if (e.musculosPrincipais.some((m) => g.musculos.includes(m))) total[g.id] += i.series
      else if (e.musculosSecundarios.some((m) => g.musculos.includes(m))) total[g.id] += i.series * 0.5
    }
  }
  return total
}

const lista = (itens: string[]) => (itens.length <= 1 ? itens.join('') : `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`)

/** Padrões que um dia deveria ter, pelo foco. Dia livre conta como corpo inteiro. */
const PADROES_DO_FOCO: Record<FocoForca, Padrao[]> = {
  'corpo-inteiro': ['joelho', 'quadril', 'empurrar', 'puxar', 'core'],
  livre: ['joelho', 'quadril', 'empurrar', 'puxar', 'core'],
  superior: ['empurrar', 'puxar', 'empurrar', 'puxar'],
  inferior: ['joelho', 'quadril', 'joelho', 'core'],
  pernas: ['joelho', 'quadril', 'joelho', 'panturrilha'],
  empurrar: ['empurrar', 'empurrar', 'empurrar', 'bracos'],
  puxar: ['puxar', 'puxar', 'puxar', 'bracos'],
  peito: ['empurrar', 'empurrar', 'empurrar'],
  costas: ['puxar', 'puxar', 'puxar'],
  ombros: ['empurrar', 'empurrar', 'puxar'],
  bracos: ['bracos', 'bracos', 'bracos'],
}

const NOME_PADRAO: Record<Padrao, string> = {
  joelho: 'um exercício de pernas com joelho (agachamento, leg press)', quadril: 'um exercício de quadril (ponte, terra, flexora)',
  empurrar: 'um exercício de empurrar (peito ou ombro)', puxar: 'um exercício de puxar (costas)', core: 'um exercício de abdômen',
  bracos: 'um exercício de braço', panturrilha: 'um exercício de panturrilha', cardio: 'cardio', outro: 'outro exercício',
}

/** Melhor exercício para um padrão: do nível da pessoa, com o equipamento dela, ainda não usado na semana. */
function escolher(padrao: Padrao, ctx: Contexto, usados: Set<string>, noDia: Set<string>): ExercicioBase | undefined {
  const pool = poolDoPerfil(ctx.perfil, ctx.biblioteca).filter((e) => e.padrao === padrao && !noDia.has(e.id))
  const temCarga = pool.some((e) => e.resistencia === 'carga')
  const nota = (e: ExercicioBase) => (usados.has(e.id) ? 10 : 0) + (e.papel === 'principal' ? 0 : 2) + (temCarga && e.resistencia === 'corpo' ? 2 : 0)
  return [...pool].sort((a, b) => nota(a) - nota(b) || a.id.localeCompare(b.id))[0]
}

const usadosNoPlano = (plano: Plano) => new Set(plano.dias.flatMap((d) => d.itens.map((i) => i.exercicioId)))

/** "Completar este dia": acrescenta o que falta para o dia ter os padrões do foco dele. */
export function completarDia(plano: Plano, diaId: string, ctx: Contexto): Sugestao[] {
  const dia = plano.dias.find((d) => d.id === diaId)
  if (!dia || dia.tipo !== 'forca') return []
  const ex = porIdDe(ctx.biblioteca)
  const foco = (dia.foco === 'cardio' || dia.foco === 'leve' ? 'livre' : dia.foco) as FocoForca
  const tem = dia.itens.map((i) => ex(i.exercicioId)?.padrao)
  const faltam: Padrao[] = []
  const restante = [...tem]
  for (const p of PADROES_DO_FOCO[foco]) {
    const k = restante.indexOf(p)
    if (k >= 0) restante.splice(k, 1)
    else faltam.push(p)
  }
  const usados = usadosNoPlano(plano)
  const noDia = new Set(dia.itens.map((i) => i.exercicioId))
  const sugestoes: Sugestao[] = []
  const vistos = new Set<Padrao>()
  for (const p of faltam) {
    const e = escolher(p, ctx, usados, noDia)
    if (!e) continue
    noDia.add(e.id)
    sugestoes.push({
      acao: 'adicionar', diaId, item: itemPadrao(e, ctx.perfil),
      motivo: vistos.has(p) ? `Que tal mais ${NOME_PADRAO[p]}? O dia fica mais completo.` : `Falta ${NOME_PADRAO[p]} neste dia.`,
    })
    vistos.add(p)
  }
  return sugestoes
}

const TIPO_DO_FOCO: Record<FocoForca, { tipo: TipoTreino; dias: number }> = {
  'corpo-inteiro': { tipo: 'corpo-inteiro', dias: 3 }, livre: { tipo: 'corpo-inteiro', dias: 3 },
  superior: { tipo: 'superior-inferior', dias: 4 }, inferior: { tipo: 'superior-inferior', dias: 4 },
  empurrar: { tipo: 'abc', dias: 3 }, puxar: { tipo: 'abc', dias: 3 }, pernas: { tipo: 'abc', dias: 3 },
  peito: { tipo: 'abcde', dias: 5 }, costas: { tipo: 'abcde', dias: 5 }, ombros: { tipo: 'abcde', dias: 5 }, bracos: { tipo: 'abcde', dias: 5 },
}

/** "Montar este dia": um dia inteiro pelas regras do Malhaí, no foco escolhido. Troca os exercícios do dia. */
export function montarDia(plano: Plano, diaId: string, foco: FocoForca, ctx: Contexto, hoje = new Date()): Sugestao[] {
  const dia = plano.dias.find((d) => d.id === diaId)
  if (!dia) return []
  const { tipo, dias } = TIPO_DO_FOCO[foco]
  try {
    const base = montarPlano({ ...ctx.perfil, diasPorSemana: dias }, ctx.biblioteca, hoje, { tipo, modelo: true })
    const igual = base.dias.find((d) => d.foco === (foco === 'livre' ? 'corpo-inteiro' : foco))
    if (!igual?.itens.length) return []
    const nome = foco === 'livre' || foco === 'corpo-inteiro' ? 'corpo inteiro' : foco === 'superior' ? 'parte de cima' : foco === 'inferior' ? 'pernas' : foco
    return [{ acao: 'substituir-dia', diaId, itens: igual.itens, motivo: `Um dia de ${nome} montado pelas regras do Malhaí, no tempo que você tem.` }]
  } catch {
    return []
  }
}

/** "Completar a semana": completa cada dia e cobre os grupos grandes que faltam na semana. */
export function completarSemana(plano: Plano, ctx: Contexto): Sugestao[] {
  let atual = plano
  const sugestoes: Sugestao[] = []
  for (const d of plano.dias.filter((x) => x.tipo === 'forca')) {
    const s = completarDia(atual, d.id, ctx)
    sugestoes.push(...s)
    atual = aplicar(atual, s)
  }
  // Grupos grandes que ainda não aparecem: entram no dia de força com menos exercícios.
  const series = seriesPorGrupo(atual.dias.flatMap((d) => d.itens), ctx.biblioteca)
  for (const g of GRUPOS_GRANDES.filter((x) => series[x.id] === 0)) {
    const dias = atual.dias.filter((d) => d.tipo === 'forca').sort((a, b) => a.itens.length - b.itens.length)
    if (!dias.length) break
    const usados = usadosNoPlano(atual)
    const pool = poolDoPerfil(ctx.perfil, ctx.biblioteca).filter((e) => e.musculosPrincipais.some((m) => g.musculos.includes(m)) && !usados.has(e.id))
    const e = pool.sort((a, b) => (a.papel === 'principal' ? 0 : 1) - (b.papel === 'principal' ? 0 : 1) || a.id.localeCompare(b.id))[0]
    if (!e) continue
    const s: Sugestao = { acao: 'adicionar', diaId: dias[0].id, item: itemPadrao(e, ctx.perfil), motivo: `Falta ${g.nome} na semana.` }
    sugestoes.push(s)
    atual = aplicar(atual, [s])
  }
  return sugestoes
}

/** "Trocar": até 3 opções compatíveis para um exercício do dia. */
export function trocar(plano: Plano, diaId: string, indice: number, ctx: Contexto): Sugestao[] {
  const dia = plano.dias.find((d) => d.id === diaId)
  const atual = dia?.itens[indice]
  if (!dia || !atual) return []
  return alternativasPara(atual.exercicioId, ctx.perfil, ctx.biblioteca, dia.itens.map((i) => i.exercicioId))
    .slice(0, 3)
    .map((e) => ({ acao: 'trocar' as const, diaId, indice, exercicioId: e.id, motivo: `${e.nome}: trabalha o mesmo movimento, com o que você tem.` }))
}

/** Aplica as sugestões aceitas. Devolve um plano novo (o antigo serve para desfazer). */
export function aplicar(plano: Plano, sugestoes: Sugestao[]): Plano {
  let dias = plano.dias
  for (const s of sugestoes) {
    dias = dias.map((d) => {
      if (d.id !== s.diaId) return d
      if (s.acao === 'adicionar') return { ...d, itens: [...d.itens, s.item] }
      if (s.acao === 'substituir-dia') return { ...d, itens: s.itens.map((i) => ({ ...i })) }
      return { ...d, itens: d.itens.map((i, k) => (k === s.indice ? { ...i, exercicioId: s.exercicioId } : i)) }
    })
  }
  return { ...plano, dias }
}

export interface Conferencia {
  /** Séries por semana em cada grupo grande. */
  series: Record<string, number>
  /** Até 3 observações, no tom de sugestão. */
  notas: string[]
}

/** "Conferir meu treino": séries por músculo na semana e até 3 observações. Nunca dá nota nem diz que está errado. */
export function conferir(plano: Plano, ctx: Contexto): Conferencia {
  const forca = plano.dias.filter((d) => d.tipo === 'forca')
  const series = seriesPorGrupo(forca.flatMap((d) => d.itens), ctx.biblioteca)
  const notas: string[] = []
  const nome = (id: string) => GRUPOS_GRANDES.find((g) => g.id === id)!.nome

  // 1. Grupo grande que não aparece.
  const faltam = GRUPOS_GRANDES.filter((g) => series[g.id] === 0).map((g) => g.nome)
  if (faltam.length) notas.push(`Falta ${lista(faltam)} na semana. Você pode usar "Completar a semana".`)

  // 2. Grupo treinado em um dia só.
  const diasCom = (id: string) => forca.filter((d) => seriesPorGrupo(d.itens, ctx.biblioteca)[id] >= 1).length
  const umaVez = GRUPOS_GRANDES.filter((g) => series[g.id] > 0 && diasCom(g.id) === 1 && forca.length >= 2).map((g) => g.nome)
  if (umaVez.length) notas.push(`Que tal treinar ${lista(umaVez)} em mais um dia? Duas vezes na semana costuma render mais.`)

  // 3. Muitas séries de um músculo (recuperação).
  const muito = GRUPOS_GRANDES.filter((g) => series[g.id] > AJUDA.seriesAvisoRecuperacao).map((g) => g.nome)
  if (muito.length) notas.push(`Você tem mais de ${AJUDA.seriesAvisoRecuperacao} séries de ${lista(muito)} na semana. Que tal tirar algumas, para dar tempo de recuperar?`)

  // 4. O mesmo músculo com muitas séries em dias seguidos.
  for (const a of forca) for (const b of forca) {
    if (a.diaSemana >= b.diaSemana || !vizinhos(a.diaSemana, b.diaSemana)) continue
    const [sa, sb] = [seriesPorGrupo(a.itens, ctx.biblioteca), seriesPorGrupo(b.itens, ctx.biblioteca)]
    const seguidos = GRUPOS_GRANDES.filter((g) => g.id !== 'core' && sa[g.id] >= AJUDA.seriesMuitasNoDia && sb[g.id] >= AJUDA.seriesMuitasNoDia)
    if (seguidos.length) notas.push(`${lista(seguidos.map((g) => g.nome)).replace(/^./, (c) => c.toUpperCase())} com muitas séries em ${NOMES_DIAS[a.diaSemana]} e ${NOMES_DIAS[b.diaSemana]}, dias seguidos. Você pode trocar a ordem dos dias.`)
  }

  // 5. Tempo bem acima do que a pessoa tem.
  const unilaterais = new Set(ctx.biblioteca.filter((e) => e.unilateral).map((e) => e.id))
  const longos = forca.filter((d) => duracaoDia(d.itens, d.hiit, d.aquecimento, unilaterais) / 60 > ctx.perfil.minutosPorTreino * AJUDA.fracaoTempoAcima)
  if (longos.length) notas.push(`${lista(longos.map((d) => d.nome))} ${longos.length > 1 ? 'passam' : 'passa'} bem dos ${ctx.perfil.minutosPorTreino} minutos que você tem. Que tal tirar uma série de alguns exercícios?`)

  // 6. Nenhum dia de descanso.
  if (plano.dias.length >= 7) notas.push('Falta um dia de descanso. O descanso também faz parte do treino.')

  // 7. Poucas séries para quem quer ganhar massa.
  if (ctx.perfil.objetivo === 'ganhar-massa') {
    const poucas = GRUPOS_GRANDES.filter((g) => g.id !== 'core' && series[g.id] > 0 && series[g.id] < AJUDA.seriesBomComeco[0]).map((g) => nome(g.id))
    if (poucas.length) notas.push(`Para ganhar massa, ${AJUDA.seriesBomComeco[0]} a ${AJUDA.seriesBomComeco[1]} séries por músculo na semana é um bom começo. ${lista(poucas).replace(/^./, (c) => c.toUpperCase())} ${poucas.length > 1 ? 'estão' : 'está'} abaixo disso.`)
  }
  return { series, notas: notas.slice(0, AJUDA.maxObservacoes) }
}

/** Texto curto de uma sugestão para a lista (o que muda). */
export function descreverSugestao(s: Sugestao, plano: Plano, biblioteca: ExercicioBase[]): string {
  const ex = porIdDe(biblioteca)
  const dia = plano.dias.find((d) => d.id === s.diaId) as DiaTreino
  if (s.acao === 'adicionar') return `Adicionar ${ex(s.item.exercicioId)?.nome ?? s.item.exercicioId} em ${dia.nome}`
  if (s.acao === 'substituir-dia') return `Montar ${dia.nome}: ${s.itens.map((i) => ex(i.exercicioId)?.nome ?? i.exercicioId).join(', ')}`
  return `Trocar ${ex(dia.itens[s.indice]?.exercicioId)?.nome} por ${ex(s.exercicioId)?.nome}`
}
