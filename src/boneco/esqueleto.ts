// Esqueleto: ossos, medidas, cinemática direta (a partir de qualquer raiz) e inversa (dois ossos).
import type { Junta, Lado, Posicoes, RegraDobra, Vec, Vista } from './tipos'

export const AREA = { largura: 300, altura: 300, chao: 285 }

export const rad = (g: number) => (g * Math.PI) / 180
export const grau = (r: number) => (r * 180) / Math.PI
export const dir = (g: number): Vec => [Math.cos(rad(g)), Math.sin(rad(g))]
export const soma = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1]]
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]]
export const esc = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k]
export const dist = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1])
export const anguloDe = (a: Vec, b: Vec) => grau(Math.atan2(b[1] - a[1], b[0] - a[0]))
/** Normaliza para (-180, 180]. */
export const norm = (g: number) => {
  let x = ((g + 180) % 360 + 360) % 360 - 180
  if (x === -180) x = 180
  return x
}
/** Gira o vetor local (a, p) para o referencial de um osso com ângulo g: a ao longo, p a 90° no sentido horário da tela. */
export const local = (g: number, a: number, p: number): Vec => {
  const [c, s] = dir(g)
  return [a * c - p * s, a * s + p * c]
}

/**
 * Um osso liga duas juntas. O ângulo vem de um parâmetro da pose somado a um desvio fixo.
 * Ossos de deslocamento (ombro, quadril lateral) usam o ângulo do tronco.
 */
export interface Osso {
  de: Junta
  para: Junta
  comprimento: number
  parametro: string
  desvio: number
  /** Desenhado como membro (para testes de comprimento e de dobra). */
  membro: boolean
}

/** Pé apoiado: tornozelo 10 acima do chão, ponta do pé com raio 4,5 tocando o chão. */
export const PE_COMPRIMENTO = 18
/** De frente e sentado, a coxa aponta para quem olha: aparece curta. */
export const COXA_SENTADO = 20
/** De costas e ajoelhado, a canela aponta para quem olha: aparece curta. */
export const CANELA_AJOELHADO = 16
export const PE_PLANO = grau(Math.asin(5.5 / PE_COMPRIMENTO))

function offset(de: Junta, para: Junta, parametro: string, a: number, p: number): Osso {
  return { de, para, comprimento: Math.hypot(a, p), parametro, desvio: grau(Math.atan2(p, a)), membro: false }
}
function osso(de: Junta, para: Junta, comprimento: number, parametro: string): Osso {
  return { de, para, comprimento, parametro, desvio: 0, membro: true }
}

function ossosDaVista(vista: Vista): Osso[] {
  const lateral = vista === 'lateral'
  // No referencial do tronco (ângulo apontando para cima), p > 0 é para a frente na vista lateral
  // e para o lado esquerdo da pessoa (direita da tela) na vista frontal.
  const ombroP = lateral ? 3 : 22
  const quadrilP = lateral ? 0 : 11
  const lista: Osso[] = [
    osso('quadril', 'coluna', 28, 'tronco'),
    osso('coluna', 'pescoco', 30, 'torax'),
    osso('pescoco', 'cabeca', 17, 'cabeca'),
    offset('pescoco', 'ombroE', 'torax', -7, ombroP),
    offset('pescoco', 'ombroD', 'torax', -7, lateral ? ombroP : -ombroP),
    offset('quadril', 'quadrilE', 'tronco', 0, quadrilP),
    offset('quadril', 'quadrilD', 'tronco', 0, -quadrilP),
  ]
  for (const l of ['E', 'D'] as Lado[]) {
    lista.push(
      osso(`ombro${l}`, `cotovelo${l}`, 31, `braco${l}`),
      osso(`cotovelo${l}`, `punho${l}`, 27, `antebraco${l}`),
      osso(`punho${l}`, `mao${l}`, 11, `mao${l}`),
      osso(`quadril${l}`, `joelho${l}`, vista.endsWith('-sentado') ? COXA_SENTADO : 46, `coxa${l}`),
      osso(`joelho${l}`, `tornozelo${l}`, vista === 'costas-ajoelhado' ? CANELA_AJOELHADO : 46, `canela${l}`),
      osso(`tornozelo${l}`, `pontaPe${l}`, lateral ? PE_COMPRIMENTO : 9, `pe${l}`),
    )
  }
  return lista
}

const CACHE: Partial<Record<Vista, Osso[]>> = {}
export function ossos(vista: Vista): Osso[] {
  return (CACHE[vista] ??= ossosDaVista(vista))
}

export const JUNTAS: Junta[] = [
  'quadril', 'coluna', 'pescoco', 'cabeca', 'ombroE', 'ombroD', 'cotoveloE', 'cotoveloD',
  'punhoE', 'punhoD', 'maoE', 'maoD', 'quadrilE', 'quadrilD', 'joelhoE', 'joelhoD',
  'tornozeloE', 'tornozeloD', 'pontaPeE', 'pontaPeD',
]

/** Cinemática direta: percorre a árvore a partir da raiz, em qualquer sentido dos ossos. */
export function cinematicaDireta(
  vista: Vista,
  angulos: Record<string, number>,
  raiz: Junta,
  posRaiz: Vec,
): Posicoes {
  const lista = ossos(vista)
  const pos: Partial<Posicoes> = { [raiz]: posRaiz }
  const fila: Junta[] = [raiz]
  while (fila.length) {
    const j = fila.shift()!
    for (const o of lista) {
      const ang = (angulos[o.parametro] ?? 0) + o.desvio
      if (o.de === j && pos[o.para] === undefined) {
        pos[o.para] = soma(pos[j]!, esc(dir(ang), o.comprimento))
        fila.push(o.para)
      } else if (o.para === j && pos[o.de] === undefined) {
        pos[o.de] = sub(pos[j]!, esc(dir(ang), o.comprimento))
        fila.push(o.de)
      }
    }
  }
  return pos as Posicoes
}

/** Dobra relativa do segundo osso em relação ao primeiro, em graus (-180, 180]. */
export const dobraRelativa = (a: Vec, b: Vec, c: Vec) => norm(anguloDe(b, c) - anguloDe(a, b))

/**
 * Sinal permitido da dobra relativa em cada vista.
 * Lateral (pessoa olhando para a direita): o joelho vai para a frente (+), o cotovelo para trás (-).
 * Frontal: o joelho não pode ir para dentro; o cotovelo segue o ângulo natural de carregar.
 */
export function sinalDobra(vista: Vista, articulacao: 'joelho' | 'cotovelo', lado: Lado): 1 | -1 {
  if (vista === 'lateral') return articulacao === 'joelho' ? 1 : -1
  if (articulacao === 'joelho') return lado === 'D' ? -1 : 1
  return lado === 'D' ? 1 : -1
}

/** Confere se uma dobra respeita a regra. Retorna a folga (negativa = errada). */
export function folgaDobra(
  vista: Vista,
  articulacao: 'joelho' | 'cotovelo',
  lado: Lado,
  regra: RegraDobra,
  a: Vec, b: Vec, c: Vec,
): number {
  if (regra === 'tras-baixo') return Math.min(a[0] - b[0], b[1] - a[1])
  const rel = dobraRelativa(a, b, c) * sinalDobra(vista, articulacao, lado)
  // Tolerância de 3° para membros esticados; limite de 165° de dobra.
  return Math.min(rel + 3, 165 - rel)
}

/**
 * Cinemática inversa de dois ossos: leva a ponta até o alvo, mantendo os comprimentos,
 * e escolhe a solução que dobra para o lado permitido.
 */
export function ik2(
  base: Vec, alvo: Vec, l1: number, l2: number,
  escolhe: (meio: Vec, fim: Vec) => number,
): { a1: number; a2: number } {
  const d = Math.min(Math.max(dist(base, alvo), Math.abs(l1 - l2) + 1e-6), l1 + l2 - 1e-6)
  const phi = anguloDe(base, alvo)
  const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)
  const alfa = grau(Math.acos(Math.min(1, Math.max(-1, cosA))))
  const ponta = soma(base, esc(dir(phi), d))
  let melhor = { a1: phi, a2: phi, nota: -Infinity }
  for (const s of [1, -1]) {
    const a1 = phi + s * alfa
    const meio = soma(base, esc(dir(a1), l1))
    const a2 = anguloDe(meio, ponta)
    const nota = escolhe(meio, ponta)
    if (nota > melhor.nota) melhor = { a1, a2, nota }
  }
  return { a1: melhor.a1, a2: melhor.a2 }
}
