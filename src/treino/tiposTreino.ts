// Tipos de treino: o que cada um é, para quem serve, quando o Malhaí monta e qual ele recomenda.
// Tudo por regra, sem inteligência artificial. Os números ficam em config.ts.
import { FORCA, MIN_FORCA_DEPOIS_DA_TROCA, OBJETIVOS_COM_MAIS_CARDIO, RECOMENDACAO } from './config'
import type { FocoForca, Nivel, Perfil, TipoTreino } from './tipos'

export interface InfoTipo {
  id: TipoTreino
  nome: string
  /** Outros nomes que a pessoa pode conhecer. */
  apelidos?: string
  diasForca: string
  oQueE: string
  paraQuem: string
  pontoFraco: string
  /** Observação que aparece antes de escolher (frequência por músculo, por exemplo). */
  observacao?: string
}

export const TIPOS: InfoTipo[] = [
  {
    id: 'corpo-inteiro', nome: 'Corpo inteiro', apelidos: 'full body', diasForca: '2 a 3 dias de força',
    oQueE: 'Cada treino trabalha o corpo todo: pernas, peito, costas e abdômen. Entre um treino e outro fica um dia de descanso.',
    paraQuem: 'Para quem está começando ou tem poucos dias na semana.',
    pontoFraco: 'Cada treino tem poucos exercícios por músculo. Com mais dias livres, outro tipo pode render mais.',
  },
  {
    id: 'corpo-inteiro-cardio', nome: 'Corpo inteiro com cardio', diasForca: '3 dias de força e 1 a 3 de cardio',
    oQueE: 'Três treinos de corpo inteiro na semana. Nos outros dias, cardio, como caminhada, bicicleta ou esteira.',
    paraQuem: 'Para quem quer força e fôlego.',
    pontoFraco: 'A força fica em 3 dias. Se o objetivo é só ganhar massa, os dias de cardio ajudam menos nisso.',
  },
  {
    id: 'superior-inferior', nome: 'Superior e inferior', apelidos: 'upper/lower', diasForca: '4 dias de força',
    oQueE: 'Um dia trabalha a parte de cima do corpo e o outro, as pernas. Cada músculo treina duas vezes na semana.',
    paraQuem: 'Para quem já treina e tem 4 dias.',
    pontoFraco: 'Se você faltar um dia, um lado do corpo fica com menos treino naquela semana.',
  },
  {
    id: 'abc', nome: 'A/B/Pernas', apelidos: 'ABC, push/pull/legs', diasForca: '3 ou 6 dias de força',
    oQueE: 'A: peito, ombro e tríceps (empurrar). B: costas e bíceps (puxar). C: pernas. Push quer dizer empurrar, pull é puxar e legs, pernas. São a mesma ideia com nomes diferentes.',
    paraQuem: 'Para quem gosta de treinar um grupo por vez.',
    pontoFraco: 'Com 3 dias, cada músculo treina uma vez por semana. Com 6 dias, duas vezes.',
    observacao: 'Com 3 dias, cada músculo treina uma vez por semana. Com 6 dias, duas vezes.',
  },
  {
    id: 'ppl-ul', nome: 'A/B/Pernas com superior e inferior', diasForca: '5 dias de força',
    oQueE: 'Três dias de A/B/Pernas (empurrar, puxar e pernas) e dois de superior e inferior. Cada músculo treina duas vezes na semana.',
    paraQuem: 'Para quem tem 5 dias.',
    pontoFraco: 'São muitos dias seguidos de força. Dormir bem e comer bem fazem mais diferença.',
  },
  {
    id: 'abcde', nome: 'Um grupo por dia', apelidos: 'ABCDE', diasForca: '5 dias de força',
    oQueE: 'Cada dia é de um grupo: peito, costas, pernas, ombros e braços.',
    paraQuem: 'Para avançados que preferem treinar assim.',
    pontoFraco: 'Cada músculo trabalha uma vez por semana. Por isso o Malhaí não recomenda este tipo, mas ele fica disponível.',
    observacao: 'Cada músculo trabalha uma vez por semana.',
  },
]
export const infoTipo = (t: TipoTreino) => TIPOS.find((x) => x.id === t)!

/** Frase que vale para todos os tipos. */
export const TEXTO_MANTER = 'O melhor treino é o que você consegue manter.'

/** Sequência dos dias de força de cada tipo. */
export function focosDoTipo(tipo: TipoTreino, nForca: number): FocoForca[] {
  switch (tipo) {
    case 'corpo-inteiro':
    case 'corpo-inteiro-cardio':
      return Array(nForca).fill('corpo-inteiro')
    case 'superior-inferior':
      return Array.from({ length: nForca }, (_, k) => (k % 2 === 0 ? 'superior' : 'inferior'))
    case 'abc':
      return Array.from({ length: nForca }, (_, k) => (['empurrar', 'puxar', 'pernas'] as const)[k % 3])
    case 'ppl-ul':
      return ['empurrar', 'puxar', 'pernas', 'superior', 'inferior'].slice(0, nForca) as FocoForca[]
    case 'abcde':
      return ['peito', 'costas', 'pernas', 'ombros', 'bracos'].slice(0, nForca) as FocoForca[]
  }
}

export type Encaixe =
  | { ok: true; forca: number; cardio: number }
  | { ok: false; motivo: 'nivel' | 'dias'; texto: string; diasQueServem: number[] }

const DIAS = [2, 3, 4, 5, 6]

/** Quantos dias de força e de cardio o tipo tem para este nível e dias. Sem encaixe, explica por quê. */
export function encaixe(tipo: TipoTreino, nivel: Nivel, dias: number): Encaixe {
  const so = (n: Nivel[]) => n.includes(nivel)
  const calc = (d: number): { forca: number; cardio: number } | null => {
    switch (tipo) {
      case 'corpo-inteiro': return d <= 3 ? { forca: d, cardio: 0 } : null
      case 'corpo-inteiro-cardio': return d >= 4 ? { forca: 3, cardio: d - 3 } : null
      case 'superior-inferior': return d >= 4 && FORCA.maxDias[nivel] >= 4 ? { forca: 4, cardio: d - 4 } : null
      case 'abc':
        if (d < 3) return null
        return d === 6 && nivel === 'avancado' ? { forca: FORCA.maxDiasAbcDuasVezes, cardio: 0 } : { forca: 3, cardio: d - 3 }
      case 'ppl-ul':
      case 'abcde': return d >= 5 && FORCA.maxDias[nivel] >= 5 ? { forca: 5, cardio: d - 5 } : null
    }
  }
  // O Malhaí não monta divisões para quem está começando.
  if (nivel === 'iniciante' && !['corpo-inteiro', 'corpo-inteiro-cardio'].includes(tipo)) {
    return {
      ok: false, motivo: 'nivel', diasQueServem: [],
      texto: 'Para quem está começando, o Malhaí monta só treinos de corpo inteiro. Se quiser este tipo mesmo assim, você pode montar o seu.',
    }
  }
  if ((tipo === 'ppl-ul' || tipo === 'abcde') && !so(['avancado'])) {
    return {
      ok: false, motivo: 'nivel', diasQueServem: [],
      texto: 'Este tipo tem 5 dias de força. O Malhaí monta assim só para quem é avançado. Se quiser mesmo assim, você pode montar o seu.',
    }
  }
  const r = calc(dias)
  if (r) return { ok: true, ...r }
  const servem = DIAS.filter((d) => calc(d))
  return {
    ok: false, motivo: 'dias', diasQueServem: servem,
    texto: `Este tipo pede ${infoTipo(tipo).diasForca}. Você escolheu ${dias} dias. Dá para mudar os dias para ${listaDias(servem)} ou ver outro tipo.`,
  }
}

function listaDias(d: number[]) {
  if (d.length <= 1) return d.join('')
  return `${d.slice(0, -1).join(', ')} ou ${d[d.length - 1]}`
}

export interface Recomendacao { tipo: TipoTreino; forca: number; cardio: number; motivo: string }

/** Tipo recomendado pelas regras de config.ts, com o motivo dito com os dados da pessoa. */
export function recomendar(perfil: Pick<Perfil, 'nivel' | 'diasPorSemana' | 'objetivo'>): Recomendacao {
  const dias = Math.min(6, Math.max(2, perfil.diasPorSemana))
  const base = RECOMENDACAO[perfil.nivel][dias]
  let forca = base.tipo === 'abc' && dias === 6 ? FORCA.maxDiasAbcDuasVezes : dias - base.cardio
  let trocou = false
  if (OBJETIVOS_COM_MAIS_CARDIO.includes(perfil.objetivo) && dias >= 4 && forca - 1 >= MIN_FORCA_DEPOIS_DA_TROCA) {
    forca -= 1
    trocou = true
  }
  const tipo: TipoTreino = forca <= 3 ? (dias > forca ? 'corpo-inteiro-cardio' : 'corpo-inteiro')
    : forca === 4 ? 'superior-inferior' : forca === 5 ? 'ppl-ul' : 'abc'
  const cardio = dias - forca
  const experiencia = perfil.nivel === 'iniciante' ? 'está começando' : perfil.nivel === 'intermediario' ? 'já treina há algum tempo' : 'treina há bastante tempo'
  const efeito: Record<TipoTreino, string> = {
    'corpo-inteiro': 'Assim cada treino trabalha o corpo todo, com um dia de descanso entre eles.',
    'corpo-inteiro-cardio': `Assim são 3 treinos de força para o corpo todo e ${cardio} ${cardio === 1 ? 'dia' : 'dias'} de cardio.`,
    'superior-inferior': 'Assim cada músculo trabalha duas vezes na semana.',
    abc: 'Assim cada grupo treina duas vezes na semana.',
    'ppl-ul': 'Assim cada músculo trabalha duas vezes na semana.',
    abcde: 'Assim cada grupo tem um dia só para ele.',
  }
  const troca = trocou ? ' Como o seu objetivo pede mais fôlego, um dos dias virou cardio.' : ''
  return { tipo, forca, cardio, motivo: `Você tem ${dias} dias e ${experiencia}. ${efeito[tipo]}${troca}` }
}

/** Os tipos em ordem para a tela: o recomendado primeiro. */
export function tiposEmOrdem(recomendado: TipoTreino): InfoTipo[] {
  return [infoTipo(recomendado), ...TIPOS.filter((t) => t.id !== recomendado)]
}

/** Semana de exemplo em 7 quadradinhos: "F" força (com o foco), "C" cardio, "" descanso. */
export function semanaExemplo(tipo: TipoTreino, nivel: Nivel, dias: number): { dia: number; rotulo: string; tipo: 'forca' | 'cardio' | 'descanso' }[] {
  const e = encaixe(tipo, nivel, dias)
  const r = e.ok ? e : (() => {
    // Sem encaixe: mostra com os primeiros dias que servem (ou o padrão do tipo).
    const d = e.diasQueServem[0] ?? (tipo === 'corpo-inteiro' ? 3 : tipo === 'superior-inferior' ? 4 : tipo === 'abc' ? 3 : 5)
    const calc = encaixe(tipo, 'avancado', d)
    return calc.ok ? calc : { forca: 3, cardio: 0 }
  })()
  const total = r.forca + r.cardio
  const semana = DIAS_EXEMPLO[total] ?? DIAS_EXEMPLO[3]
  const forcaDias = escolherDiasForca(semana, r.forca, tipo === 'corpo-inteiro' || tipo === 'corpo-inteiro-cardio' ? false : true)
  const focos = focosDoTipo(tipo, r.forca)
  let k = 0
  return Array.from({ length: 7 }, (_, dia) => {
    if (forcaDias.includes(dia)) return { dia, rotulo: ROTULO_FOCO[focos[k++]], tipo: 'forca' as const }
    if (semana.includes(dia)) return { dia, rotulo: 'Cardio', tipo: 'cardio' as const }
    return { dia, rotulo: 'Descanso', tipo: 'descanso' as const }
  })
}

export const ROTULO_FOCO: Record<FocoForca, string> = {
  'corpo-inteiro': 'Corpo inteiro', superior: 'Superior', inferior: 'Inferior', empurrar: 'A', puxar: 'B', pernas: 'Pernas',
  peito: 'Peito', costas: 'Costas', ombros: 'Ombros', bracos: 'Braços', livre: 'Treino',
}

// Cópia local para não criar dependência circular com regras.ts.
const DIAS_EXEMPLO: Record<number, number[]> = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 2, 4, 5], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] }

/** Dias vizinhos na semana (domingo e segunda também são). */
export const vizinhos = (a: number, b: number) => (b - a + 7) % 7 === 1 || (a - b + 7) % 7 === 1

function subconjuntos<T>(lista: T[], n: number): T[][] {
  if (n === 0) return [[]]
  if (lista.length < n) return []
  const [primeiro, ...resto] = lista
  return [...subconjuntos(resto, n - 1).map((s) => [primeiro, ...s]), ...subconjuntos(resto, n)]
}

/** Tamanho de cada sequência de dias seguidos (em volta da semana). */
function blocosSeguidos(dias: number[]): number[] {
  const marcado = new Set(dias)
  const blocos: number[] = []
  for (const d of dias) {
    if (marcado.has((d + 6) % 7)) continue
    let n = 0
    for (let x = d; marcado.has(x) && n < 7; x = (x + 1) % 7) n++
    blocos.push(n)
  }
  return blocos.length || !dias.length ? blocos : [dias.length]
}

/** Escolhe em quais dias da semana cai a força: o mais espalhado possível. */
export function escolherDiasForca(semana: number[], quantos: number, permiteSeguidos: boolean): number[] {
  const opcoes = subconjuntos(semana, quantos)
    .filter((s) => permiteSeguidos || s.every((a) => s.every((b) => a === b || !vizinhos(a, b))))
  const custo = (s: number[]) => blocosSeguidos(s).reduce((t, n) => t + n * n, 0)
  opcoes.sort((a, b) => custo(a) - custo(b))
  return opcoes[0] ?? semana.slice(0, Math.max(1, Math.min(quantos, semana.length)))
}
