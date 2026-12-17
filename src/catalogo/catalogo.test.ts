import { describe, expect, test } from 'vitest'
// O CSV original fica fora do repositório: o teste só roda onde ele existe (no computador do projeto).
const ENTREGUE = Object.values(import.meta.glob<string>('../../../catalogo_exercicios_malhai.csv', { query: '?raw', import: 'default', eager: true }))[0]
import { ATIVIDADES, CATALOGO, ehTecnico, GRUPOS_QUE_PUXAM, itemDoCatalogo, lerCatalogo } from '.'
import { CATALOGO_REGRAS, ESCONDIDOS, EXERCICIOS, FORA_DO_CATALOGO, instrucoesCompletas, TODOS } from '../exercicios'

// O app ainda não mede distância: o que o catálogo mede em distância é feito por tempo.
const MEDIDA: Record<string, string> = { repeticoes: 'repeticoes', segundos: 'segundos', distancia: 'segundos' }

/**
 * Exercícios publicados na rodada 4 (etapa 6). Os que não ficaram claros no boneco 2D ficam de fora:
 * ostra, abdução em quatro apoios, abertura com elástico, crucifixo reto e inclinado com halteres,
 * giro russo e abdominal oblíquo (o movimento vai na direção de quem olha ou quase não aparece).
 */
export const RODADA_4: string[] = [
  'elevacao-pelvica-no-banco',
  'gluteo-na-maquina',
  'levantamento-terra-com-elastico',
  'remada-curvada-com-elastico',
  'puxada-alta-com-elastico',
  'remada-invertida-na-barra',
  'puxada-com-pegada-fechada',
  'supino-sentado-na-maquina',
  'supino-com-elastico',
  'desenvolvimento-na-maquina',
  'desenvolvimento-sentado-com-halteres',
  'agachamento-goblet-com-kettlebell',
  'afundo-para-tras',
  'passada-caminhando',
  'agachamento-sumo-com-halteres',
  'agachamento-no-smith',
  'agachamento-hack-na-maquina',
  'levantamento-terra-com-barra',
  'elevacao-pelvica-na-maquina',
  'desenvolvimento-com-barra',
  'supino-declinado-com-barra',
  'supino-fechado-com-barra',
  'remada-cavalinho',
  'remada-unilateral-na-polia',
  'pulldown-com-bracos-estendidos-na-polia',
  'barra-fixa-supinada',
  'rosca-scott-na-maquina',
  'triceps-testa-com-halteres',
  'triceps-coice-com-halter',
  'rosca-direta-na-polia',
  'rosca-direta-com-barra-w',
  'elevacao-lateral-na-polia',
  'elevacao-frontal-com-halteres',
  'elevacao-de-pernas-deitado',
  'prancha-invertida',
  'abdominal-na-maquina',
  'panturrilha-em-pe-com-halteres',
  'escada-ergometrica',
]

/** Correções feitas no catálogo entregue: a passada caminhando é contada por repetições (passos). */
const CORRECOES: Record<string, Partial<(typeof CATALOGO)[number]>> = {
  'passada-caminhando': { medida: 'repeticoes' },
}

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
    // As colunas papel e resistencia foram acrescentadas pelo Malhaí (rodada 4) e não existem no arquivo entregue.
    const semNovas = (l: typeof CATALOGO) => l.map(({ papel: _p, resistencia: _r, ...resto }) => resto)
    const corrigido = lerCatalogo(ENTREGUE!).map((i) => ({ ...i, ...CORRECOES[i.id] }))
    expect(semNovas(corrigido)).toEqual(semNovas(CATALOGO))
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

  test('para o usuário aparecem as ondas 1 e 2, os tiros de corrida e os 45 da rodada 4, menos os escondidos', () => {
    const prontos = CATALOGO.filter((i) => i.onda === 1 || i.onda === 2 || i.id === 'tiros-de-corrida' || RODADA_4.includes(i.id)).map((i) => i.id)
    expect(prontos).toHaveLength(75 + RODADA_4.length)
    const escondidos = ESCONDIDOS.map((e) => e.id)
    expect(escondidos.sort()).toEqual(['crucifixo-invertido-com-halteres', 'encolhimento-com-halteres', 'voador-na-maquina'])
    expect(EXERCICIOS.map((e) => e.id).sort()).toEqual(prontos.filter((id) => !escondidos.includes(id)).sort())
  })

  test('papel e resistência seguem as regras da rodada 4', () => {
    const papel = (id: string) => itemDoCatalogo(id)!.papel
    const res = (id: string) => itemDoCatalogo(id)!.resistencia
    for (const id of ['elevacao-lateral-com-halteres', 'crossover-na-polia', 'voador-na-maquina', 'mergulho-no-banco', 'encolhimento-com-halteres',
      'crucifixo-invertido-com-halteres', 'puxada-para-o-rosto-na-polia', 'cadeira-abdutora', 'cadeira-adutora', 'perdigueiro', 'super-homem',
      'agachamento-isometrico-na-parede', 'cadeira-extensora', 'rosca-direta', 'prancha', 'panturrilha-em-pe']) expect(papel(id), id).toBe('complementar')
    for (const id of ['agachamento-barra', 'supino-reto', 'remada-curvada', 'terra-romeno-halteres', 'leg-press-45', 'flexao']) expect(papel(id), id).toBe('principal')
    expect(res('flexao-inclinada')).toBe('corpo')
    expect(res('leg-press-45')).toBe('carga')
    expect(res('balanco-com-kettlebell')).toBe('carga')
    expect(res('barra-fixa-assistida-na-maquina')).toBe('maquina-assistida')
    expect(res('corrida-esteira')).toBe('corpo')
    for (const i of CATALOGO.filter((x) => x.equipamento.includes('elastico') && x.tipo === 'exercicio')) expect(i.resistencia, i.id).toBe('elastico')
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
