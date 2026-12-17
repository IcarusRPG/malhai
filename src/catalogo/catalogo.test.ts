import { describe, expect, test } from 'vitest'
// O CSV original fica fora do repositório: o teste só roda onde ele existe (no computador do projeto).
const ENTREGUE = Object.values(import.meta.glob<string>('../../../catalogo_exercicios_malhai.csv', { query: '?raw', import: 'default', eager: true }))[0]
import { ATIVIDADES, CATALOGO, ehTecnico, GRUPOS_QUE_PUXAM, itemDoCatalogo, lerCatalogo } from '.'
import { CATALOGO_REGRAS, EXERCICIOS, FORA_DO_CATALOGO, instrucoesCompletas, TODOS } from '../exercicios'

// O app ainda não mede distância: o que o catálogo mede em distância é feito por tempo.
const MEDIDA: Record<string, string> = { repeticoes: 'repeticoes', segundos: 'segundos', distancia: 'segundos' }

describe('catálogo oficial', () => {
  test('tem 444 itens, sem id repetido: 428 exercícios e 16 atividades', () => {
    expect(CATALOGO).toHaveLength(444)
    expect(new Set(CATALOGO.map((i) => i.id)).size).toBe(444)
    expect(CATALOGO.filter((i) => i.tipo === 'exercicio')).toHaveLength(428)
    expect(ATIVIDADES).toHaveLength(16)
  })

  test('as ondas têm as quantidades combinadas', () => {
    const conta = (o: unknown) => CATALOGO.filter((i) => i.onda === o).length
    expect([conta(1), conta(2), conta(3), conta(4), conta('registro')]).toEqual([20, 54, 145, 209, 16])
  })

  test.skipIf(!ENTREGUE)('é igual ao arquivo entregue (com as correções listadas)', () => {
    const original = lerCatalogo(ENTREGUE!)
    expect(original).toEqual(CATALOGO)
  })

  test('todo arquivo de exercício está no catálogo, e os dados batem', () => {
    expect(FORA_DO_CATALOGO).toEqual([])
    for (const e of EXERCICIOS) {
      const c = itemDoCatalogo(e.id)!
      expect(e.nome, e.id).toBe(c.nome)
      expect(e.nivel, e.id).toBe(c.nivel)
      expect([...e.equipamento].sort(), e.id).toEqual([...c.equipamento].sort())
      expect(e.medida, e.id).toBe(MEDIDA[c.medida])
      expect(!!e.unilateral, e.id).toBe(c.umLado)
      expect(e.impacto ?? 'baixo', e.id).toBe(c.impacto)
    }
  })

  test('para o usuário aparecem as ondas 1 e 2 (74) e os tiros de corrida do HIIT', () => {
    const prontos = CATALOGO.filter((i) => i.onda === 1 || i.onda === 2 || i.id === 'tiros-de-corrida').map((i) => i.id)
    expect(prontos).toHaveLength(75)
    expect(EXERCICIOS.map((e) => e.id).sort()).toEqual(prontos.sort())
  })

  test('o gerador só usa itens liberados, e "puxar" é só costas ou dorsais', () => {
    for (const e of CATALOGO_REGRAS) {
      const c = itemDoCatalogo(e.id)!
      expect(c.noGerador, e.id).toBe(true)
      if (e.grupo === 'puxar') expect(GRUPOS_QUE_PUXAM, e.id).toContain(c.grupoPrincipal)
    }
  })

  test('avançados, olímpicos e de pescoço são técnicos e ficam fora do gerador', () => {
    const tecnicos = CATALOGO.filter(ehTecnico)
    expect(tecnicos.find((i) => i.id === 'arremesso-olimpico')).toBeTruthy()
    expect(tecnicos.find((i) => i.padrao === 'pescoço')).toBeTruthy()
    expect(tecnicos.filter((i) => i.noGerador).map((i) => i.id)).toEqual([])
  })

  test('a onda 2 inteira já tem instruções completas, com o nome do catálogo', () => {
    const onda2 = CATALOGO.filter((i) => i.onda === 2)
    for (const i of onda2) {
      const e = TODOS.find((x) => x.id === i.id)
      expect(e, i.id).toBeTruthy()
      expect(instrucoesCompletas(e!), i.id).toBe(true)
      expect(e!.nome, i.id).toBe(i.nome)
      for (const alt of e!.alternativas) expect(itemDoCatalogo(alt), `${i.id} → ${alt}`).toBeTruthy()
    }
  })

  test('sem estilos misturados: ou todos os visíveis têm vídeo 3D, ou nenhum', () => {
    const com = EXERCICIOS.filter((e) => e.midia).length
    expect([0, EXERCICIOS.length]).toContain(com)
    for (const e of EXERCICIOS.filter((x) => x.midia)) {
      expect(e.midia!.alt.length, e.id).toBeGreaterThan(10)
      expect(e.midia!.video, e.id).toBe(`midia/${e.id}.mp4`)
    }
  })
})
