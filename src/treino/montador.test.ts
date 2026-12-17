import { describe, expect, test } from 'vitest'
import { EXERCICIOS } from '../exercicios'
import { aplicar, completarDia, completarSemana, conferir, montarDia, trocar } from './ajuda'
import {
  adicionarItens, alternarDupla, copiarDia, definirTipoDia, duplicarItem, errosDoPlano, modelo, moverItem, planoVazio, recalcular, removerItem, tipoDoDia,
} from './montador'
import { concluirSerie, novaSessao } from './sessao'
import type { Perfil, Plano } from './tipos'

const perfil: Perfil = {
  nome: 'Teste', nascimento: '1990-01-01', alturaCm: 175, pesoKg: 80, objetivo: 'ganhar-massa', nivel: 'iniciante',
  local: 'academia', equipamentos: ['barra', 'banco', 'halteres', 'polia', 'maquina', 'barra-fixa', 'esteira'], diasPorSemana: 3, minutosPorTreino: 60,
  cardioMinutosSemana: 0, cardioOnde: [], triagem: { liberado: true, data: '2026-12-01', versao: 1 },
}
const ctx = { perfil, biblioteca: EXERCICIOS }
const ex = (id: string) => EXERCICIOS.find((e) => e.id === id)!
const unilaterais = new Set(EXERCICIOS.filter((e) => e.unilateral).map((e) => e.id))

/** Treino de 3 dias montado do zero, como no celular: segunda, quarta e sexta. */
function tresDias(): Plano {
  let p = planoVazio('t1', new Date(2026, 11, 16))
  for (const d of [0, 2, 4]) p = definirTipoDia(p, d, 'treino', perfil)
  return p
}

describe('montador', () => {
  test('monta um treino de 3 dias do zero', () => {
    let p = tresDias()
    expect(p.dias.map((d) => [d.diaSemana, d.nome])).toEqual([[0, 'Treino A'], [2, 'Treino B'], [4, 'Treino C']])
    expect(new Set(p.dias.map((d) => d.id)).size).toBe(3)
    expect(errosDoPlano(p)).toHaveLength(3)
    for (const d of p.dias) p = adicionarItens(p, d.id, [ex('agachamento-goblet-com-halter'), ex('remada-unilateral-halter')], perfil)
    p = recalcular(p, unilaterais)
    expect(errosDoPlano(p)).toEqual([])
    expect(p.dias.every((d) => d.minutosEstimados > 5)).toBe(true)
    expect(p.origem).toBe('proprio')
  })

  test('virar descanso e voltar mantém o id do dia; cardio troca o tipo', () => {
    let p = tresDias()
    const idB = p.dias[1].id
    p = definirTipoDia(p, 2, 'cardio', perfil)
    expect(tipoDoDia(p, 2)).toBe('cardio')
    expect(p.dias[1].id).toBe(idB)
    expect(p.dias[1].atividade).toMatch(/minutos de cardio/)
    p = definirTipoDia(p, 2, 'descanso')
    expect(p.dias.map((d) => d.diaSemana)).toEqual([0, 4])
    p = definirTipoDia(p, 6, 'treino')
    expect(new Set(p.dias.map((d) => d.id)).size).toBe(3)
  })

  test('adicionar, duplicar, mover, remover e copiar o dia', () => {
    let p = tresDias()
    const a = p.dias[0].id
    p = adicionarItens(p, a, [ex('agachamento-goblet-com-halter'), ex('supino-reto-com-halteres'), ex('remada-unilateral-halter')], perfil)
    p = duplicarItem(p, a, 1)
    expect(p.dias[0].itens.map((i) => i.exercicioId)).toEqual(['agachamento-goblet-com-halter', 'supino-reto-com-halteres', 'supino-reto-com-halteres', 'remada-unilateral-halter'])
    p = moverItem(p, a, 3, 0)
    expect(p.dias[0].itens[0].exercicioId).toBe('remada-unilateral-halter')
    p = removerItem(p, a, 2)
    expect(p.dias[0].itens).toHaveLength(3)
    p = copiarDia(p, a, 5)
    const sabado = p.dias.find((d) => d.diaSemana === 5)!
    expect(sabado.itens.map((i) => i.exercicioId)).toEqual(p.dias[0].itens.map((i) => i.exercicioId))
    expect(sabado.id).not.toBe(a)
  })

  test('bi-set: mesma quantidade de séries e descanso só no fim', () => {
    let p = tresDias()
    const a = p.dias[0].id
    p = adicionarItens(p, a, [ex('supino-reto-com-halteres'), ex('remada-unilateral-halter'), ex('agachamento-goblet-com-halter')], perfil)
    p = alternarDupla(p, a, 0)
    expect(p.dias[0].itens[0].conjugado).toBe(true)
    // Um exercício não entra em duas duplas.
    expect(alternarDupla(p, a, 1)).toEqual(p)
    let s = novaSessao(p, a, 0)
    s = concluirSerie(s, { repeticoes: 10 }, 0)
    expect(s.descansoAte).toBeUndefined()
    s = concluirSerie(s, { repeticoes: 10 }, 0)
    expect(s.descansoAte).toBe(p.dias[0].itens[1].descanso * 1000)
  })

  test('só bloqueia dia vazio e números fora dos limites', () => {
    let p = tresDias()
    for (const d of p.dias) p = adicionarItens(p, d.id, [ex('agachamento-goblet-com-halter')], perfil)
    expect(errosDoPlano(p)).toEqual([])
    const ruim = { ...p, dias: p.dias.map((d, k) => (k === 0 ? { ...d, itens: [{ ...d.itens[0], series: 11, repeticoes: [1, 60] as [number, number], descanso: 900 }] } : d)) }
    expect(errosDoPlano(ruim)).toHaveLength(3)
    // Opinião não bloqueia: 7 dias de treino com um exercício só passam.
    let semana = planoVazio('t2')
    for (let d = 0; d < 7; d++) semana = definirTipoDia(semana, d, 'treino')
    for (const d of semana.dias) semana = adicionarItens(semana, d.id, [ex('rosca-direta-com-halteres')], perfil)
    expect(errosDoPlano(semana)).toEqual([])
  })

  test('modelo A/B/Pernas para quem está começando: pode montar, com exercícios do nível', () => {
    const m = modelo('abc', perfil, EXERCICIOS, 't3', new Date(2026, 11, 16))
    expect(m.origem).toBe('proprio')
    expect(m.tipo).toBe('abc')
    expect(m.dias.filter((d) => d.tipo === 'forca').map((d) => d.foco)).toEqual(['empurrar', 'puxar', 'pernas'])
    for (const d of m.dias) for (const i of d.itens) expect(ex(i.exercicioId).nivel, i.exercicioId).toBe('iniciante')
  })
})

describe('ajuda do Malhaí', () => {
  test('completar o dia acrescenta os padrões que faltam, sem aplicar sozinho', () => {
    let p = tresDias()
    const a = p.dias[0].id
    p = adicionarItens(p, a, [ex('agachamento-goblet-com-halter')], perfil)
    const s = completarDia(p, a, ctx)
    expect(s.map((x) => x.acao)).toEqual(['adicionar', 'adicionar', 'adicionar', 'adicionar'])
    expect(p.dias[0].itens).toHaveLength(1)
    const depois = aplicar(p, s)
    const padroes = depois.dias[0].itens.map((i) => ex(i.exercicioId).padrao)
    for (const x of ['joelho', 'quadril', 'empurrar', 'puxar', 'core']) expect(padroes).toContain(x)
    for (const x of s) expect(x.motivo).toMatch(/^(Falta|Que tal)/)
  })

  test('montar o dia e completar a semana', () => {
    const p = tresDias()
    const m = montarDia(p, p.dias[1].id, 'superior', ctx)
    expect(m).toHaveLength(1)
    const comB = aplicar(p, m)
    expect(comB.dias[1].itens.length).toBeGreaterThan(2)
    const semana = aplicar(p, completarSemana(p, ctx))
    const c = conferir(semana, ctx)
    for (const g of ['peito', 'costas', 'quadriceps', 'posterior', 'gluteos', 'ombros', 'core']) expect(c.series[g], g).toBeGreaterThan(0)
  })

  test('conferir: até 3 notas, no tom de sugestão, sem nota ou "errado"', () => {
    let p = planoVazio('t4')
    for (let d = 0; d < 7; d++) p = definirTipoDia(p, d, 'treino')
    for (const d of p.dias) p = adicionarItens(p, d.id, [ex('supino-reto-com-halteres'), ex('supino-reto-com-halteres'), ex('supino-reto-com-halteres')], perfil)
    const c = conferir(p, ctx)
    expect(c.notas.length).toBeGreaterThan(0)
    expect(c.notas.length).toBeLessThanOrEqual(3)
    expect(c.notas.join(' ')).not.toMatch(/errad|nota \d|pontua/i)
    expect(c.notas[0]).toMatch(/^Falta/)
    expect(c.series.peito).toBe(p.dias.flatMap((d) => d.itens).reduce((t, i) => t + i.series, 0))
  })

  test('trocar sugere até 3 exercícios compatíveis', () => {
    let p = tresDias()
    p = adicionarItens(p, p.dias[0].id, [ex('supino-reto-com-halteres')], perfil)
    const t = trocar(p, p.dias[0].id, 0, ctx)
    expect(t.length).toBeGreaterThan(0)
    expect(t.length).toBeLessThanOrEqual(3)
    const depois = aplicar(p, [t[0]])
    expect(depois.dias[0].itens[0].exercicioId).not.toBe('supino-reto-com-halteres')
  })
})
