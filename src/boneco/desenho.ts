// Transforma um quadro (posição das juntas) em formas SVG: corpo com volume, destaque de músculos
// e equipamentos. Serve para a animação, para as imagens paradas e para as imagens de conferência.
import { AREA, PE_PLANO, esc, local, soma, sub } from './esqueleto'
import type { Exercicio, Junta, Lado, Musculo, Quadro, Vec, Vista } from './tipos'

export const CORES = {
  fundo: '#0E0F12',
  corpo: '#FFFFFF',
  corpoTras: '#8F929B',
  destaque: '#FF9A1F',
  /** Músculo secundário: o laranja a 40% sobre o corpo branco, já misturado (a legenda usa a mesma cor). */
  secundario: '#FFD7A5',
  linha: '#3D4048',
  linhaClara: '#C9C5BF',
}

export interface Forma {
  d: string
  cor: string
  /** Largura de traço da própria forma (arredonda cantos de polígonos). */
  traco?: number
  opacidade?: number
}
export interface Camada {
  formas: Forma[]
  /** Sombra de volume, sem contorno, entre o corpo e os músculos. */
  sombras?: Forma[]
  destaques: Forma[]
  contorno: boolean
}
export interface Cena {
  camadas: Camada[]
}

const f1 = (n: number) => Math.round(n * 10) / 10
const pt = (v: Vec) => `${f1(v[0])} ${f1(v[1])}`

/** Cápsula afunilada: dois círculos unidos pelas tangentes externas. */
export function capsula(a: Vec, b: Vec, r1: number, r2: number): string {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1])
  if (d < Math.abs(r1 - r2) + 0.01) {
    const [c, r] = r1 >= r2 ? [a, r1] : [b, r2]
    return circulo(c, r)
  }
  const th = Math.atan2(b[1] - a[1], b[0] - a[0])
  const beta = Math.acos((r1 - r2) / d)
  const n1: Vec = [Math.cos(th + beta), Math.sin(th + beta)]
  const n2: Vec = [Math.cos(th - beta), Math.sin(th - beta)]
  const grandeB = beta > Math.PI / 2 ? 1 : 0
  const grandeA = beta < Math.PI / 2 ? 1 : 0
  return [
    `M${pt(soma(a, esc(n1, r1)))}`,
    `L${pt(soma(b, esc(n1, r2)))}`,
    `A${f1(r2)} ${f1(r2)} 0 ${grandeB} 0 ${pt(soma(b, esc(n2, r2)))}`,
    `L${pt(soma(a, esc(n2, r1)))}`,
    `A${f1(r1)} ${f1(r1)} 0 ${grandeA} 0 ${pt(soma(a, esc(n1, r1)))}Z`,
  ].join('')
}

export function circulo(c: Vec, r: number): string {
  return `M${f1(c[0] - r)} ${f1(c[1])}a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0Z`
}

const poligono = (pts: Vec[]) => `M${pts.map(pt).join('L')}Z`

/** Curva fechada suave: liga os pontos médios com curvas que passam perto de cada ponto. */
function curvaFechada(pts: Vec[]): string {
  const n = pts.length
  const meio = (i: number): Vec => {
    const [a, b] = [pts[i % n], pts[(i + 1) % n]]
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  }
  let d = `M${pt(meio(n - 1))}`
  for (let i = 0; i < n; i++) d += `Q${pt(pts[i])} ${pt(meio(i))}`
  return `${d}Z`
}

/** Perfil de fuso: largura total no meio do músculo, afinando até as pontas. */
const fuso = (t: number) => Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.28)

/** Espessura (raio) de cada parte do corpo nas duas pontas. */
const RAIOS = {
  braco: [7.5, 6],
  antebraco: [6, 4.6],
  mao: [4.6, 4],
  coxa: [12, 8.5],
  canela: [8.5, 5.5],
  pescoco: 6,
  cabeca: 12.5,
} as const

/** Contorno do tronco: [posição ao longo (0 = quadril, 1 = pescoço), frente, trás]. */
const TRONCO: Record<'lateral' | 'frontal', [number, number, number][]> = {
  lateral: [
    [0, 11, 14],
    [0.25, 11, 11],
    [0.5, 11, 9.5],
    [0.78, 14, 11],
    [0.94, 11.5, 10],
    [1.04, 5, 6],
  ],
  frontal: [
    [0, 18, 18],
    [0.3, 14, 14],
    [0.55, 13, 13],
    [0.85, 18.5, 18.5],
    [0.97, 18, 18],
    [1.04, 8, 8],
  ],
}
const TRACO_TRONCO = 6

type Parte = 'tronco' | 'bacia' | 'braco' | 'antebraco' | 'coxa' | 'canela'
type LadoDestaque = 'ant' | 'post' | 'centro' | 'externo'
interface Regiao { parte: Parte; de: number; ate: number; lado: LadoDestaque }
const R = (parte: Parte, de: number, ate: number, lado: LadoDestaque): Regiao => ({ parte, de, ate, lado })

/** Onde cada músculo aparece em cada vista. */
type VistaDesenho = 'lateral' | 'frontal' | 'costas'
export const MUSCULOS: Record<Musculo, { nome: string } & Record<VistaDesenho, Regiao[]>> = {
  quadriceps: { nome: 'Quadríceps', lateral: [R('coxa', 0.12, 0.88, 'ant')], frontal: [R('coxa', 0.12, 0.88, 'centro')], costas: [] },
  'posterior-coxa': { nome: 'Posterior de coxa', lateral: [R('coxa', 0.15, 0.85, 'post')], frontal: [], costas: [R('coxa', 0.15, 0.85, 'centro')] },
  gluteos: { nome: 'Glúteos', lateral: [R('bacia', 0, 1, 'post')], frontal: [R('tronco', 0, 0.12, 'externo')], costas: [R('tronco', -0.02, 0.16, 'externo')] },
  panturrilha: { nome: 'Panturrilha', lateral: [R('canela', 0.08, 0.55, 'post')], frontal: [R('canela', 0.08, 0.5, 'externo')], costas: [R('canela', 0.08, 0.55, 'centro')] },
  core: { nome: 'Abdômen e core', lateral: [R('tronco', 0.06, 0.6, 'ant')], frontal: [R('tronco', 0.06, 0.6, 'centro')], costas: [] },
  lombar: { nome: 'Lombar', lateral: [R('tronco', 0.12, 0.45, 'post')], frontal: [], costas: [R('tronco', 0.14, 0.42, 'centro')] },
  peitoral: { nome: 'Peitoral', lateral: [R('tronco', 0.66, 0.92, 'ant')], frontal: [R('tronco', 0.68, 0.92, 'centro')], costas: [] },
  // De costas, as dorsais ocupam as laterais do tronco, largas em cima e finas embaixo (o "V").
  dorsais: { nome: 'Dorsais', lateral: [R('tronco', 0.45, 0.85, 'post')], frontal: [R('tronco', 0.5, 0.82, 'externo')], costas: [R('tronco', 0.3, 0.88, 'externo')] },
  trapezio: { nome: 'Trapézio', lateral: [R('tronco', 0.86, 1.02, 'post')], frontal: [R('tronco', 0.94, 1.03, 'centro')], costas: [R('tronco', 0.72, 1.03, 'centro')] },
  ombros: { nome: 'Ombros', lateral: [R('braco', -0.05, 0.32, 'centro')], frontal: [R('braco', -0.05, 0.32, 'centro')], costas: [R('braco', -0.05, 0.32, 'centro')] },
  biceps: { nome: 'Bíceps', lateral: [R('braco', 0.25, 0.88, 'ant')], frontal: [R('braco', 0.3, 0.88, 'centro')], costas: [] },
  triceps: { nome: 'Tríceps', lateral: [R('braco', 0.25, 0.88, 'post')], frontal: [], costas: [R('braco', 0.3, 0.88, 'centro')] },
  antebraco: { nome: 'Antebraço', lateral: [R('antebraco', 0.08, 0.7, 'centro')], frontal: [R('antebraco', 0.08, 0.7, 'centro')], costas: [R('antebraco', 0.08, 0.7, 'centro')] },
  // Só nos vídeos 3D: o boneco desenhado não tem estas regiões.
  adutores: { nome: 'Adutores', lateral: [], frontal: [R('coxa', 0.05, 0.6, 'centro')], costas: [] },
  abdutores: { nome: 'Abdutores', lateral: [R('coxa', -0.05, 0.3, 'centro')], frontal: [R('coxa', -0.05, 0.3, 'externo')], costas: [R('coxa', -0.05, 0.3, 'externo')] },
  pescoco: { nome: 'Pescoço', lateral: [], frontal: [], costas: [] },
}

/** Ponto e normal do tronco na posição s. A normal aponta para a frente (lateral) ou para a esquerda da pessoa (frontal). */
function eixoTronco(q: Quadro, s: number): { p: Vec; n: Vec } {
  const { quadril, coluna, pescoco } = q.posicoes
  const [a, b, t] = s <= 0.5 ? [quadril, coluna, s / 0.5] : [coluna, pescoco, (s - 0.5) / 0.5]
  const u = sub(b, a)
  const len = Math.hypot(u[0], u[1])
  const un: Vec = [u[0] / len, u[1] / len]
  return { p: soma(a, esc(u, t)), n: [-un[1], un[0]] }
}

function larguraTronco(vista: Vista, s: number): [number, number] {
  const tab = TRONCO[vista === 'lateral' ? 'lateral' : 'frontal']
  if (s <= tab[0][0]) return [tab[0][1], tab[0][2]]
  for (let i = 1; i < tab.length; i++) {
    if (s <= tab[i][0]) {
      const k = (s - tab[i - 1][0]) / (tab[i][0] - tab[i - 1][0])
      return [tab[i - 1][1] + k * (tab[i][1] - tab[i - 1][1]), tab[i - 1][2] + k * (tab[i][2] - tab[i - 1][2])]
    }
  }
  const u = tab[tab.length - 1]
  return [u[1], u[2]]
}

function amostras(de: number, ate: number, n = 8) {
  return Array.from({ length: n + 1 }, (_, i) => de + ((ate - de) * i) / n)
}

/** Sombra do tronco: faixa nas costas (lateral) ou no lado direito da tela (frontal). */
function sombraTronco(q: Quadro, vista: Vista): string {
  const ss = amostras(0.02, 1, 12)
  const lado = (k: (i: number) => number) => ss.map((s, i) => {
    const { p, n } = eixoTronco(q, s)
    const [fr, tr] = larguraTronco(vista, s)
    const kk = k(i)
    return vista !== 'lateral' ? soma(p, esc(n, kk * fr)) : sub(p, esc(n, kk * tr))
  })
  const sinal = vista !== 'lateral' ? -1 : 1
  const fora = lado(() => 0.98 * sinal)
  const dentro = lado((i) => (0.98 - 0.45 * fuso(i / (ss.length - 1))) * sinal)
  return curvaFechada([...fora, ...dentro.slice(1, -1).reverse()])
}

function troncoForma(q: Quadro, vista: Vista): string {
  const ss = TRONCO[vista === 'lateral' ? 'lateral' : 'frontal'].map((x) => x[0])
  const frente = ss.map((s) => { const { p, n } = eixoTronco(q, s); return soma(p, esc(n, larguraTronco(vista, s)[0])) })
  const tras = ss.map((s) => { const { p, n } = eixoTronco(q, s); return sub(p, esc(n, larguraTronco(vista, s)[1])) })
  return poligono([...frente, ...tras.reverse()])
}

/** Bacia arredondada, para o tronco não terminar em quina. */
function bacia(q: Quadro, vista: Vista): string {
  const [fr, tr] = larguraTronco(vista, 0.06)
  const { p, n } = eixoTronco(q, 0.06)
  return circulo(soma(p, esc(n, (fr - tr) / 2)), (fr + tr) / 2 + 1)
}

function destaqueTronco(q: Quadro, vista: Vista, r: Regiao): string[] {
  const ss = amostras(r.de, r.ate, 12)
  const faixa = (de: number, ate: number) => {
    // de/ate: fração da largura, positiva para a frente, negativa para trás. A faixa tem forma de fuso.
    const [c, h] = [(de + ate) / 2, (ate - de) / 2]
    const lado = (sinal: number) => ss.map((s, i) => {
      const k = c + sinal * h * fuso(i / (ss.length - 1))
      const { p, n } = eixoTronco(q, s)
      const [fr, tr] = larguraTronco(vista, s)
      return soma(p, esc(n, k >= 0 ? k * fr : k * tr))
    })
    return curvaFechada([...lado(1), ...lado(-1).slice(1, -1).reverse()])
  }
  switch (r.lado) {
    case 'ant': return [faixa(0.12, 0.98)]
    case 'post': return [faixa(-0.98, -0.12)]
    case 'centro': return [faixa(-0.62, 0.62)]
    case 'externo': return [faixa(0.4, 0.98), faixa(-0.98, -0.4)]
  }
}

/** Linha da coluna, no meio das costas: mostra que o boneco está de costas. */
function colunaVertebral(q: Quadro): string {
  const a = eixoTronco(q, 0.14).p
  const b = eixoTronco(q, 0.9).p
  return capsula(a, b, 1.1, 1.1)
}

/** Glúteo na vista lateral: uma forma só, entre o fim do tronco e o alto da coxa, na parte de trás. */
function destaqueGluteo(q: Quadro): string {
  const { p, n } = eixoTronco(q, 0.04)
  const tr = larguraTronco('lateral', 0.04)[1]
  const noTronco = sub(p, esc(n, tr * 0.3))
  const [a, b] = [q.posicoes.quadrilD, q.posicoes.joelhoD]
  const u = sub(b, a)
  const un: Vec = esc(u, 1 / Math.hypot(u[0], u[1]))
  const tras: Vec = [-un[1], un[0]]
  const naCoxa = soma(soma(a, esc(u, 0.16)), esc(tras, RAIOS.coxa[0] * 0.3))
  const centro: Vec = [(noTronco[0] + naCoxa[0]) / 2, (noTronco[1] + naCoxa[1]) / 2]
  return circulo(centro, 7)
}

/** Faixa de músculo dentro de um osso, sem sair do contorno. */
function destaqueMembro(a: Vec, b: Vec, r1: number, r2: number, r: Regiao, vista: Vista, centroX: number): string | null {
  const u = sub(b, a)
  const len = Math.hypot(u[0], u[1])
  const un: Vec = [u[0] / len, u[1] / len]
  // Nos membros, a frente fica a -90° da direção do osso (vista lateral, pessoa olhando para a direita).
  let n: Vec = [un[1], -un[0]]
  let lado = r.lado
  if (vista !== 'lateral') {
    if (lado === 'post') return null
    if (lado === 'ant') lado = 'centro'
    if (lado === 'externo') {
      // Lado de fora: a normal que se afasta do meio do corpo.
      const meio = soma(a, esc(u, 0.5))
      const perp: Vec = [-un[1], un[0]]
      n = perp[0] * (meio[0] - centroX) >= 0 ? perp : [un[1], -un[0]]
      lado = 'ant'
    }
  }
  const [k0, k1] = lado === 'centro' ? [-0.6, 0.6] : lado === 'post' ? [-0.92, -0.05] : [0.05, 0.92]
  const [c, h] = [(k0 + k1) / 2, (k1 - k0) / 2]
  const ss = amostras(Math.max(0, r.de), Math.min(1, r.ate), 10)
  const borda = (sinal: number) => ss.map((s, i) => {
    const raio = r1 + (r2 - r1) * s
    return soma(soma(a, esc(u, s)), esc(n, (c + sinal * h * fuso(i / (ss.length - 1))) * raio))
  })
  return curvaFechada([...borda(1), ...borda(-1).slice(1, -1).reverse()])
}

/**
 * Sombra de volume ao longo de um osso: uma faixa no lado oposto à luz, que vem do alto e da frente.
 * Na vista lateral fica atrás do membro; na frontal, no lado direito da tela.
 */
function sombraMembro(a: Vec, b: Vec, r1: number, r2: number, vista: Vista): string {
  const u = sub(b, a)
  const len = Math.hypot(u[0], u[1]) || 1
  const un: Vec = [u[0] / len, u[1] / len]
  let n: Vec = [-un[1], un[0]]
  if (vista !== 'lateral' && n[0] < 0) n = esc(n, -1)
  if (vista === 'lateral' && n[1] < 0 && Math.abs(n[1]) > Math.abs(n[0])) n = esc(n, -1)
  const ss = amostras(0.04, 0.96, 10)
  const borda = (k: (i: number) => number) => ss.map((s, i) => soma(soma(a, esc(u, s)), esc(n, k(i) * (r1 + (r2 - r1) * s))))
  const fora = borda(() => 0.96)
  const dentro = borda((i) => 0.96 - 0.5 * fuso(i / (ss.length - 1)))
  return curvaFechada([...fora, ...dentro.slice(1, -1).reverse()])
}

const SOMBRA = '#0E0F12'
const OPACIDADE_SOMBRA = 0.14

interface Opcoes {
  destacar: boolean
}

export function montarCena(ex: Exercicio, q: Quadro, opcoes: Opcoes): Cena {
  // Sentado de frente desenha como frontal: só a coxa é mais curta (vem do esqueleto).
  // De costas, o corpo é desenhado igual ao de frente; mudam os músculos e a linha da coluna.
  const vista: VistaDesenho = ex.vista === 'lateral' ? 'lateral' : ex.vista.startsWith('costas') ? 'costas' : 'frontal'
  const p = q.posicoes
  const camadas: Camada[] = []
  const centroX = p.quadril[0]
  const principais = new Set(ex.musculosPrincipais)
  const secundarios = new Set(ex.musculosSecundarios)
  const nivel = (m: Musculo) => (principais.has(m) ? 1 : secundarios.has(m) ? 0.4 : 0)
  const corDe = (op: number) => (op === 1 ? CORES.destaque : CORES.secundario)

  const destaquesDe = (parte: Parte, a: Vec, b: Vec, r1: number, r2: number): Forma[] => {
    if (!opcoes.destacar) return []
    const out: Forma[] = []
    for (const m of Object.keys(MUSCULOS) as Musculo[]) {
      const op = nivel(m)
      if (!op) continue
      for (const reg of MUSCULOS[m][vista]) {
        if (reg.parte !== parte) continue
        const d = destaqueMembro(a, b, r1, r2, reg, vista, centroX)
        if (d) out.push({ d, cor: corDe(op) })
      }
    }
    return out
  }

  const perna = (l: Lado, cor: string): Camada => {
    const [q0, j, t, pp] = [p[`quadril${l}`], p[`joelho${l}`], p[`tornozelo${l}`], p[`pontaPe${l}`]]
    const formas: Forma[] = [
      { d: capsula(q0, j, RAIOS.coxa[0], RAIOS.coxa[1]), cor },
      { d: capsula(j, t, RAIOS.canela[0], RAIOS.canela[1]), cor },
    ]
    if (vista === 'lateral') {
      const calcanhar = soma(t, local(q.angulos[`pe${l}`] - PE_PLANO, -4, 0))
      const calc = soma(calcanhar, local(q.angulos[`pe${l}`] - PE_PLANO + 90, 4.5, 0))
      formas.push({ d: capsula(t, pp, 5.5, 4.5), cor }, { d: capsula(calc, pp, 5.5, 4.5), cor })
    } else {
      formas.push({ d: capsula(t, pp, 5.5, 6), cor })
    }
    return {
      contorno: true,
      formas,
      sombras: [
        { d: sombraMembro(q0, j, RAIOS.coxa[0], RAIOS.coxa[1], vista), cor: SOMBRA, opacidade: OPACIDADE_SOMBRA },
        { d: sombraMembro(j, t, RAIOS.canela[0], RAIOS.canela[1], vista), cor: SOMBRA, opacidade: OPACIDADE_SOMBRA },
      ],
      destaques: [
        ...destaquesDe('coxa', q0, j, RAIOS.coxa[0], RAIOS.coxa[1]),
        ...destaquesDe('canela', j, t, RAIOS.canela[0], RAIOS.canela[1]),
      ],
    }
  }

  const braco = (l: Lado, cor: string): Camada => {
    const [o, c, pu, m] = [p[`ombro${l}`], p[`cotovelo${l}`], p[`punho${l}`], p[`mao${l}`]]
    return {
      contorno: true,
      formas: [
        { d: capsula(o, c, RAIOS.braco[0], RAIOS.braco[1]), cor },
        { d: capsula(c, pu, RAIOS.antebraco[0], RAIOS.antebraco[1]), cor },
        { d: capsula(pu, m, RAIOS.mao[0], RAIOS.mao[1]), cor },
      ],
      sombras: [
        { d: sombraMembro(o, c, RAIOS.braco[0], RAIOS.braco[1], vista), cor: SOMBRA, opacidade: OPACIDADE_SOMBRA },
        { d: sombraMembro(c, pu, RAIOS.antebraco[0], RAIOS.antebraco[1], vista), cor: SOMBRA, opacidade: OPACIDADE_SOMBRA },
      ],
      destaques: [
        ...destaquesDe('braco', o, c, RAIOS.braco[0], RAIOS.braco[1]),
        ...destaquesDe('antebraco', c, pu, RAIOS.antebraco[0], RAIOS.antebraco[1]),
      ],
    }
  }

  const tronco = (): Camada => {
    const destaques: Forma[] = []
    if (opcoes.destacar) {
      for (const m of Object.keys(MUSCULOS) as Musculo[]) {
        const op = nivel(m)
        if (!op) continue
        for (const reg of MUSCULOS[m][vista]) {
          if (reg.parte === 'bacia') destaques.push({ d: destaqueGluteo(q), cor: corDe(op) })
          if (reg.parte !== 'tronco') continue
          for (const d of destaqueTronco(q, vista, reg)) destaques.push({ d, cor: corDe(op) })
        }
      }
    }
    return {
      contorno: true,
      formas: [
        { d: troncoForma(q, vista), cor: CORES.corpo, traco: TRACO_TRONCO },
        { d: bacia(q, vista), cor: CORES.corpo },
        { d: capsula(p.pescoco, p.cabeca, RAIOS.pescoco, RAIOS.pescoco), cor: CORES.corpo },
        { d: circulo(p.cabeca, RAIOS.cabeca), cor: CORES.corpo },
      ],
      sombras: [
        { d: sombraTronco(q, vista), cor: SOMBRA, opacidade: OPACIDADE_SOMBRA },
        ...(vista === 'costas' ? [{ d: colunaVertebral(q), cor: SOMBRA, opacidade: 0.35 }] : []),
      ],
      destaques,
    }
  }

  const LARANJA_ESCURO = '#E0841A'
  const desenharEquip = (lista: Quadro['equipamentos']): Camada => {
    const formas: Forma[] = []
    for (const eq of lista) {
      const [x, y] = eq.pos
      if (eq.tipo === 'barra') {
        if (vista === 'lateral') {
          const r = eq.raio ?? 20
          formas.push({ d: circulo(eq.pos, r), cor: CORES.destaque })
          formas.push({ d: circulo(eq.pos, r * 0.6), cor: LARANJA_ESCURO })
          formas.push({ d: circulo(eq.pos, 3.5), cor: CORES.fundo })
        } else {
          const ang = q.angulos.torax + 90
          const [e, d] = [soma(eq.pos, local(ang, 75, 0)), soma(eq.pos, local(ang, -75, 0))]
          formas.push({ d: capsula(e, d, 2.5, 2.5), cor: CORES.destaque })
          for (const ponta of [e, d]) formas.push({ d: capsula(sub(ponta, local(ang, 0, 18)), soma(ponta, local(ang, 0, 18)), 5, 5), cor: CORES.destaque })
        }
      } else if (eq.tipo === 'halteres') {
        if (vista === 'lateral') {
          formas.push({ d: circulo(eq.pos, eq.raio ?? 9), cor: CORES.destaque })
          formas.push({ d: circulo(eq.pos, 2.5), cor: CORES.fundo })
        } else {
          // Visto de frente: pegador na horizontal com um anilho em cada ponta.
          formas.push({ d: capsula([x - 13, y], [x + 13, y], 2.5, 2.5), cor: CORES.destaque })
          for (const px of [x - 13, x + 13]) formas.push({ d: capsula([px, y - 7], [px, y + 7], 4.5, 4.5), cor: CORES.destaque })
        }
      } else if (eq.tipo === 'banco') {
        // pos = meio do estofado, em cima.
        formas.push({ d: capsula([x - 52, y + 4], [x + 52, y + 4], 4.5, 4.5), cor: CORES.destaque })
        for (const px of [x - 40, x + 40]) {
          formas.push({ d: capsula([px, y + 8], [px, AREA.chao - 3], 3, 3), cor: LARANJA_ESCURO })
          formas.push({ d: capsula([px - 9, AREA.chao - 2.5], [px + 9, AREA.chao - 2.5], 2.5, 2.5), cor: LARANJA_ESCURO })
        }
      } else if (eq.tipo === 'parede') {
        // pos = face da parede, no chão. A parede sobe até perto do topo.
        formas.push({ d: capsula([x + 5, y - 2], [x + 5, 30], 5, 5), cor: LARANJA_ESCURO })
      } else if (eq.tipo === 'polia') {
        // pos = centro da roldana de cima. A torre fica à frente da pessoa, com a pilha de pesos.
        const torre = x + 72
        const topo = y - 8
        formas.push({ d: capsula([torre, AREA.chao - 2], [torre, topo], 4, 4), cor: LARANJA_ESCURO })
        formas.push({ d: capsula([torre, topo], [x, topo], 3.5, 3.5), cor: LARANJA_ESCURO })
        formas.push({ d: capsula([torre + 18, AREA.chao - 2], [torre + 18, topo + 6], 2.5, 2.5), cor: LARANJA_ESCURO })
        // Pilha de pesos: sobe pelo trilho conforme a pessoa puxa.
        const subida = eq.curso ?? 0
        for (let k = 0; k < 5; k++) {
          const py = AREA.chao - 8 - k * 9 - subida
          formas.push({ d: capsula([torre + 4, py], [torre + 14, py], 3.5, 3.5), cor: k === 4 ? CORES.destaque : LARANJA_ESCURO })
        }
        // Cabo: da pegada até a roldana, e da roldana até o topo da pilha.
        if (eq.pegada) formas.push({ d: capsula(eq.pegada, [x, y], 0.9, 0.9), cor: CORES.linhaClara })
        formas.push({ d: capsula([torre + 9, topo + 4], [torre + 9, AREA.chao - 8 - 4 * 9 - subida], 0.9, 0.9), cor: CORES.linhaClara })
        formas.push({ d: circulo([x, y], 6), cor: CORES.destaque })
        formas.push({ d: circulo([x, y], 2), cor: CORES.fundo })
        // Pegada: barra vista de lado, na mão.
        if (eq.pegada) formas.push({ d: circulo(eq.pegada, 3.5), cor: CORES.destaque })
        if (eq.assento) {
          const [ax, ay] = eq.assento
          formas.push({ d: capsula([ax - 20, ay + 4], [ax + 20, ay + 4], 4.5, 4.5), cor: CORES.destaque })
          formas.push({ d: capsula([ax, ay + 8], [ax, AREA.chao - 3], 3, 3), cor: LARANJA_ESCURO })
          formas.push({ d: capsula([ax - 14, AREA.chao - 2.5], [ax + 14, AREA.chao - 2.5], 2.5, 2.5), cor: LARANJA_ESCURO })
        }
        if (eq.apoioJoelhos) {
          const [jx, jy] = eq.apoioJoelhos
          formas.push({ d: capsula([jx - 6, jy], [jx + 6, jy], 4.5, 4.5), cor: CORES.destaque })
          formas.push({ d: capsula([jx + 6, jy], [torre, jy - 4], 2, 2), cor: LARANJA_ESCURO })
        }
      }
      if (eq.pecas) {
        const COR = { claro: CORES.destaque, escuro: LARANJA_ESCURO, cabo: CORES.linhaClara, vazio: CORES.fundo }
        for (const pc of eq.pecas) formas.push({ d: pc.b ? capsula(pc.a, pc.b, pc.r, pc.r) : circulo(pc.a, pc.r), cor: COR[pc.cor] })
      }
      if (eq.tipo === 'esteira') {
        // pos = começo da lona, na altura onde os pés pisam. A pessoa corre para a direita.
        const [x0, x1] = [x - 100, x + 78]
        formas.push({ d: capsula([x0, y + 5.5], [x1, y + 5.5], 5.5, 5.5), cor: LARANJA_ESCURO })
        formas.push({ d: capsula([x1 - 6, y + 2], [x1 + 14, y + 2], 8, 8), cor: CORES.destaque })
        formas.push({ d: capsula([x1 + 8, y - 2], [x1 + 2, y - 112], 3.5, 3.5), cor: CORES.destaque })
        formas.push({ d: capsula([x1 + 2, y - 112], [x1 - 14, y - 118], 5, 5), cor: CORES.destaque })
        formas.push({ d: capsula([x1 + 3, y - 86], [x1 - 34, y - 86], 2.5, 2.5), cor: CORES.destaque })
        for (const px of [x0 + 8, x1 - 8]) formas.push({ d: capsula([px, y + 10], [px, AREA.chao - 2], 3, 3), cor: LARANJA_ESCURO })
        // Lona andando para trás: marcas que se deslocam com a fase do ciclo.
        const esp = 22
        const desloc = (q.fase * esp * 3) % esp
        for (let px = x1 - 8 - desloc; px > x0 + 2; px -= esp) {
          formas.push({ d: capsula([px - 3, y + 5.5], [px + 3, y + 5.5], 1.4, 1.4), cor: CORES.fundo })
        }
      }
    }
    return { contorno: true, formas, destaques: [] }
  }

  // Pernas da frente e tronco formam uma silhueta só, sem linha no quadril.
  const juntar = (...cs: Camada[]): Camada => ({
    contorno: true,
    formas: cs.flatMap((c) => c.formas),
    sombras: cs.flatMap((c) => c.sombras ?? []),
    destaques: cs.flatMap((c) => c.destaques),
  })
  const parados = q.equipamentos.filter((e) => e.parado && !e.naFrente)
  const presos = q.equipamentos.filter((e) => !e.parado || e.naFrente)
  const camadaSe = (lista: Quadro['equipamentos']) => (lista.length ? [desenharEquip(lista)] : [])
  if (vista === 'lateral') {
    // A pessoa olha para a direita: o lado direito fica perto de quem vê, o esquerdo atrás, em cinza.
    // Halteres: o primeiro é o da mão de trás, desenhado antes do braço de trás.
    const halteres = presos.filter((e) => e.tipo === 'halteres')
    const halterTras = halteres.length > 1 ? halteres.slice(0, 1) : []
    const frente = presos.filter((e) => !halterTras.includes(e))
    const atras = !!ex.animacao.bracoAtras
    camadas.push(
      ...camadaSe(halterTras),
      braco('E', CORES.corpoTras),
      perna('E', CORES.corpoTras),
      ...camadaSe(parados),
      ...(atras ? [braco('D', CORES.corpo)] : []),
      juntar(perna('D', CORES.corpo), tronco()),
      ...camadaSe(frente),
      ...(atras ? [] : [braco('D', CORES.corpo)]),
    )
  } else {
    // De costas com as mãos à frente do corpo, os braços ficam atrás do tronco.
    const atras = vista === 'costas' && !!ex.animacao.bracoAtras
    const bracos = [braco('E', CORES.corpo), braco('D', CORES.corpo)]
    camadas.push(
      ...camadaSe(parados),
      ...camadaSe(presos),
      ...(atras ? bracos : []),
      juntar(perna('E', CORES.corpo), perna('D', CORES.corpo), tronco()),
      ...(atras ? [] : bracos),
    )
  }
  return { camadas }
}

/** Raio desenhado em volta de cada junta (para conferir se algo sai da área ou atravessa o chão). */
export const RAIO_JUNTA: Record<Junta, number> = {
  quadril: 13, coluna: 11, pescoco: 6, cabeca: RAIOS.cabeca,
  ombroE: 7.5, ombroD: 7.5, cotoveloE: 6, cotoveloD: 6, punhoE: 4.6, punhoD: 4.6, maoE: 4, maoD: 4,
  quadrilE: 12, quadrilD: 12, joelhoE: 8.5, joelhoD: 8.5, tornozeloE: 5.5, tornozeloD: 5.5,
  pontaPeE: 4.5, pontaPeD: 4.5,
}

export const CONTORNO = 2.5

/** Cena em texto SVG (imagens paradas e conferência). */
export function cenaParaSvg(cena: Cena, opcoes: { chao?: boolean; tamanho?: number; fundo?: boolean } = {}): string {
  const { chao = true, tamanho = 300, fundo = true } = opcoes
  const partes: string[] = []
  if (fundo) partes.push(`<rect width="${AREA.largura}" height="${AREA.altura}" fill="${CORES.fundo}"/>`)
  if (chao) partes.push(`<line x1="12" y1="${AREA.chao}" x2="${AREA.largura - 12}" y2="${AREA.chao}" stroke="${CORES.linha}" stroke-width="2" stroke-linecap="round"/>`)
  for (const c of cena.camadas) {
    if (c.contorno) {
      for (const f of c.formas) partes.push(`<path d="${f.d}" fill="${CORES.fundo}" stroke="${CORES.fundo}" stroke-width="${(f.traco ?? 0) + CONTORNO * 2}" stroke-linejoin="round"/>`)
    }
    for (const f of c.formas) {
      partes.push(f.traco
        ? `<path d="${f.d}" fill="${f.cor}" stroke="${f.cor}" stroke-width="${f.traco}" stroke-linejoin="round"/>`
        : `<path d="${f.d}" fill="${f.cor}"/>`)
    }
    for (const f of [...(c.sombras ?? []), ...c.destaques]) partes.push(`<path d="${f.d}" fill="${f.cor}" fill-opacity="${f.opacidade ?? 1}"/>`)
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${AREA.largura} ${AREA.altura}" width="${tamanho}" height="${tamanho}">${partes.join('')}</svg>`
}

