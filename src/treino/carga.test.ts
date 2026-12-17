import { expect, test } from 'vitest'
import { CATALOGO } from '../catalogo'
import { EXERCICIOS, TODOS } from '../exercicios'
import { campoDeCarga } from './carga'

test('todo exercício com carga mostra o campo de carga', () => {
  const comCarga = TODOS.filter((e) => e.resistencia === 'carga')
  expect(comCarga.length).toBeGreaterThan(20)
  for (const e of comCarga) expect(campoDeCarga(e), e.id).toBe('carga')
  // Inclusive os que só têm "repetições" e halteres, barra, polia ou máquina.
  for (const id of ['supino-reto', 'rosca-direta', 'leg-press-45', 'cadeira-extensora']) {
    const e = EXERCICIOS.find((x) => x.id === id)
    if (e) expect(campoDeCarga(e), id).toBe('carga')
  }
})

test('cada resistência tem o seu campo', () => {
  expect(campoDeCarga({ resistencia: 'maquina-assistida', medida: 'repeticoes', grupo: 'puxar' })).toBe('ajuda')
  expect(campoDeCarga({ resistencia: 'elastico', medida: 'repeticoes', grupo: 'puxar' })).toBe('elastico')
  expect(campoDeCarga({ resistencia: 'corpo', medida: 'repeticoes', grupo: 'empurrar' })).toBe('extra')
  expect(campoDeCarga({ resistencia: 'corpo', medida: 'segundos', grupo: 'core' })).toBeNull()
  expect(campoDeCarga({ resistencia: 'corpo', medida: 'segundos', grupo: 'cardio' })).toBeNull()
})

test('no catálogo inteiro, todo item por repetições com equipamento de carga tem resistência de carga', () => {
  const deCarga: string[] = ['barra', 'halteres', 'kettlebell', 'polia', 'maquina', 'smith', 'anilha', 'barra-w', 'barra-hexagonal']
  const errados = CATALOGO.filter((i) => i.tipo === 'exercicio' && i.equipamento.some((q) => deCarga.includes(q)) &&
    !i.equipamento.includes('elastico') && !/assistid/.test(i.id) && i.medida === 'repeticoes' && i.resistencia !== 'carga').map((i) => i.id)
  expect(errados).toEqual([])
})
