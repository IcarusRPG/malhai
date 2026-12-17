// Catálogo oficial de exercícios e atividades do Malhaí (catalogo.csv, separado por ponto e vírgula).
// É a única lista de itens do app. Um exercício só aparece para o usuário quando tem animação e instruções.
import texto from './catalogo.csv?raw'

export type Nivel = 'iniciante' | 'intermediario' | 'avancado'
export type MedidaCatalogo = 'repeticoes' | 'segundos' | 'distancia'

/** Equipamentos com id fixo. Os ids antigos (barra, banco, halteres, esteira, polia) não mudam. */
export const EQUIPAMENTOS = {
  barra: 'Barra e anilhas',
  anilha: 'Anilha avulsa',
  halteres: 'Halteres',
  banco: 'Banco',
  kettlebell: 'Kettlebell',
  elastico: 'Elástico',
  polia: 'Polia (cabo)',
  maquina: 'Máquinas',
  smith: 'Smith',
  'barra-fixa': 'Barra fixa',
  paralelas: 'Paralelas',
  esteira: 'Esteira',
  bicicleta: 'Bicicleta ergométrica',
  remo: 'Remo ergométrico',
  corda: 'Corda de pular',
  caixa: 'Caixa',
  'banco-romano': 'Banco romano',
  'banco-ghd': 'Banco GHD',
  'rolo-de-punho': 'Rolo de punho',
  'barra-w': 'Barra W',
  'barra-hexagonal': 'Barra hexagonal',
  'roda-abdominal': 'Roda abdominal',
  treno: 'Trenó',
  'corda-naval': 'Corda naval',
  'fita-de-suspensao': 'Fita de suspensão',
  'apoio-fixo': 'Apoio fixo',
  'saco-de-areia': 'Saco de areia',
  argolas: 'Argolas',
  'bola-medicinal': 'Bola medicinal',
} as const
export type IdEquipamento = keyof typeof EQUIPAMENTOS

/** Grupos do formulário. "Barra e anilhas" marca também a anilha avulsa. */
export const GRUPOS_EQUIPAMENTO: { id: string; titulo: string; itens: IdEquipamento[]; recolhido?: boolean }[] = [
  { id: 'basicos', titulo: 'Básicos', itens: ['barra', 'halteres', 'banco', 'kettlebell', 'elastico'] },
  { id: 'academia', titulo: 'Academia', itens: ['polia', 'maquina', 'smith', 'barra-fixa', 'paralelas'] },
  { id: 'cardio', titulo: 'Cardio', itens: ['esteira', 'bicicleta', 'remo', 'corda'] },
  {
    id: 'outros', titulo: 'Outros', recolhido: true,
    itens: ['anilha', 'caixa', 'banco-romano', 'banco-ghd', 'rolo-de-punho', 'barra-w', 'barra-hexagonal', 'roda-abdominal',
      'treno', 'corda-naval', 'fita-de-suspensao', 'apoio-fixo', 'saco-de-areia', 'argolas', 'bola-medicinal'],
  },
]
/** Ao escolher academia, os três primeiros grupos vêm marcados. */
export const EQUIPAMENTO_ACADEMIA: IdEquipamento[] = [...GRUPOS_EQUIPAMENTO[0].itens, 'anilha', ...GRUPOS_EQUIPAMENTO[1].itens, ...GRUPOS_EQUIPAMENTO[2].itens]

const NOME_PARA_ID: Record<string, IdEquipamento> = {
  barra: 'barra', anilha: 'anilha', halteres: 'halteres', banco: 'banco', kettlebell: 'kettlebell', 'elástico': 'elastico',
  polia: 'polia', 'máquina': 'maquina', smith: 'smith', 'barra fixa': 'barra-fixa', paralelas: 'paralelas', esteira: 'esteira',
  bicicleta: 'bicicleta', remo: 'remo', corda: 'corda', caixa: 'caixa', 'banco romano': 'banco-romano', 'banco ghd': 'banco-ghd',
  'rolo de punho': 'rolo-de-punho', 'barra w': 'barra-w', 'barra hexagonal': 'barra-hexagonal', 'roda abdominal': 'roda-abdominal',
  'trenó': 'treno', 'corda naval': 'corda-naval', 'fita de suspensão': 'fita-de-suspensao', 'apoio fixo': 'apoio-fixo',
  'saco de areia': 'saco-de-areia', argolas: 'argolas', 'bola medicinal': 'bola-medicinal',
}

export interface ItemCatalogo {
  id: string
  nome: string
  tipo: 'exercicio' | 'atividade'
  grupoPrincipal: string
  padrao: string
  equipamento: IdEquipamento[]
  nivel: Nivel
  medida: MedidaCatalogo
  umLado: boolean
  impacto: 'alto' | 'baixo'
  onda: 1 | 2 | 3 | 4 | 'registro'
  noGerador: boolean
  /** Principal ou complementar, para montar o treino por padrão de movimento. */
  papel: 'principal' | 'complementar'
  /** De onde vem a resistência: corpo, carga, elástico ou máquina assistida. */
  resistencia: 'corpo' | 'carga' | 'elastico' | 'maquina-assistida'
}

const MEDIDA: Record<string, MedidaCatalogo> = { 'repetições': 'repeticoes', tempo: 'segundos', 'distância': 'distancia' }

export function lerCatalogo(csv: string): ItemCatalogo[] {
  const linhas = csv.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim())
  const cab = linhas[0].split(';')
  return linhas.slice(1).map((l) => {
    const c = Object.fromEntries(l.split(';').map((v, i) => [cab[i], v.trim()]))
    const equipamento = c.equipamento === 'nenhum' ? [] : c.equipamento.split(',').map((e) => {
      const id = NOME_PARA_ID[e.trim().toLowerCase()]
      if (!id) throw new Error(`Equipamento desconhecido em ${c.id}: ${e}`)
      return id
    })
    return {
      id: c.id,
      nome: c.nome,
      tipo: c.tipo === 'atividade' ? 'atividade' : 'exercicio',
      grupoPrincipal: c.grupo_principal,
      padrao: c.padrao,
      equipamento,
      nivel: c.nivel as Nivel,
      medida: MEDIDA[c.medida],
      umLado: c.um_lado === 'sim',
      impacto: c.impacto === 'alto' ? 'alto' : 'baixo',
      onda: c.onda === 'registro' ? 'registro' : (Number(c.onda) as 1 | 2 | 3 | 4),
      noGerador: c.no_gerador === 'sim',
      papel: c.papel === 'principal' ? 'principal' : 'complementar',
      resistencia: (['carga', 'elastico', 'maquina-assistida'].includes(c.resistencia) ? c.resistencia : 'corpo') as ItemCatalogo['resistencia'],
    }
  })
}

export const CATALOGO: ItemCatalogo[] = lerCatalogo(texto)
const POR_ID = new Map(CATALOGO.map((i) => [i.id, i]))
export const itemDoCatalogo = (id: string) => POR_ID.get(id)
export const ATIVIDADES = CATALOGO.filter((i) => i.tipo === 'atividade')

/** Só costas e dorsais contam como "puxar" nas regras (encolhimento, crucifixo invertido e rosca não contam). */
export const GRUPOS_QUE_PUXAM = ['Costas', 'Dorsais']

/** Exercício técnico: fica só na biblioteca, para quem já sabe fazer. */
export function ehTecnico(i: ItemCatalogo): boolean {
  return i.nivel === 'avancado' || i.padrao === 'pescoço' || /olímpic|arranco/i.test(i.nome)
}
export const AVISO_TECNICO = 'Exercício técnico. Aprenda com um profissional antes de usar carga.'
