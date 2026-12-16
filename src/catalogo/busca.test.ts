import { describe, expect, test } from 'vitest'
import { CATALOGO } from '.'
import { combina, termosDaBusca, textoDeBusca } from './busca'

const achar = (q: string) => CATALOGO.filter((i) => combina(textoDeBusca(i), termosDaBusca(q))).map((i) => i.id)

describe('busca do catálogo', () => {
  test('não depende de acento nem de maiúsculas', () => {
    expect(achar('FLEXAO')).toContain('flexao')
    expect(achar('glúteo')).toEqual(achar('gluteo'))
  })
  test('nomes alternativos levam ao exercício certo', () => {
    expect(achar('pulldown')).toContain('puxada-polia')
    expect(achar('puxador')).toContain('puxada-polia')
    expect(achar('stiff')).toContain('terra-romeno-halteres')
    expect(achar('hip thrust')).toContain('elevacao-pelvica-com-barra')
  })
  test('procura também por músculo e equipamento', () => {
    expect(achar('dorsais')).toContain('puxada-polia')
    expect(achar('kettlebell')).toContain('balanco-com-kettlebell')
  })
})
