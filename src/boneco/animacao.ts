// Motor único de animação: transforma os dados de um exercício em um quadro (posição de cada junta)
// para qualquer instante. Nenhum exercício tem código próprio aqui.
import {
  PE_PLANO, cinematicaDireta, dir, dist, esc, folgaDobra, ik2, local, ossos, soma, sub,
} from './esqueleto'
import type {
  Animacao, Equipamento, Exercicio, Junta, Lado, PontoFixo, PontoPeca, Pose, Posicoes, Quadro, RegraDobra, Vec, Vista,
} from './tipos'

const LADOS: Lado[] = ['E', 'D']
const BILATERAIS = ['braco', 'antebraco', 'mao', 'coxa', 'canela', 'pe'] as const

function anguloPadrao(vista: Vista): Record<string, number> {
  const base: Record<string, number> = { tronco: -90, torax: -90, cabeca: -90 }
  for (const l of LADOS) {
    // Na vista frontal o lado direito da pessoa fica à esquerda da tela.
    const fora = vista !== 'lateral' ? (l === 'D' ? 1 : -1) : 0
    base[`braco${l}`] = 90 + 5 * fora
    base[`antebraco${l}`] = 90 + 3 * fora
    base[`mao${l}`] = 90 + 3 * fora
    base[`coxa${l}`] = 90
    base[`canela${l}`] = 90
    base[`pe${l}`] = vista === 'lateral' ? PE_PLANO : 90 + 12 * fora
  }
  return base
}

interface PoseResolvida { raiz: Vec; a: Record<string, number>; alvos: Record<string, Vec> }

function resolverPoses(an: Animacao, vista: Vista): PoseResolvida[] {
  let anterior: PoseResolvida = { raiz: [150, 180], a: anguloPadrao(vista), alvos: {} }
  return an.poses.map((p: Pose) => {
    const a = { ...anterior.a }
    for (const [k, v] of Object.entries(p.angulos ?? {})) {
      if ((BILATERAIS as readonly string[]).includes(k)) for (const l of LADOS) a[`${k}${l}`] = v as number
    }
    for (const [k, v] of Object.entries(p.angulos ?? {})) {
      if (!(BILATERAIS as readonly string[]).includes(k)) a[k] = v as number
    }
    anterior = { raiz: p.raiz ?? anterior.raiz, a, alvos: { ...anterior.alvos, ...(p.alvos as Record<string, Vec>) } }
    return anterior
  })
}

/** Aceleração e desaceleração suaves. */
export const suave = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)))

const catmull = (p0: number, p1: number, p2: number, p3: number, f: number) =>
  0.5 * (2 * p1 + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f)

/**
 * Curva entre poses. No ciclo fechado (corrida) usa Catmull-Rom, que não para em cada pose.
 * Em ida e volta usa uma curva que nunca passa do valor das poses: o que fica igual entre
 * duas poses (um pé apoiado, por exemplo) fica parado de verdade.
 */
function curva(valores: number[], i: number, f: number, fechado: boolean): number {
  const n = valores.length
  const v = (k: number) => (fechado ? valores[((k % n) + n) % n] : valores[Math.min(n - 1, Math.max(0, k))])
  if (fechado) return catmull(v(i - 1), v(i), v(i + 1), v(i + 2), f)
  const tangente = (k: number) => {
    if (k <= 0 || k >= n - 1) return 0
    const d0 = v(k) - v(k - 1)
    const d1 = v(k + 1) - v(k)
    if (d0 * d1 <= 0) return 0
    const m = (d0 + d1) / 2
    const lim = 3 * Math.min(Math.abs(d0), Math.abs(d1))
    return Math.sign(m) * Math.min(Math.abs(m), lim)
  }
  const [f2, f3] = [f * f, f * f * f]
  return (2 * f3 - 3 * f2 + 1) * v(i) + (f3 - 2 * f2 + f) * tangente(i) + (-2 * f3 + 3 * f2) * v(i + 1) + (f3 - f2) * tangente(i + 1)
}

function interpolar(poses: PoseResolvida[], u: number, fechado: boolean): PoseResolvida {
  const n = poses.length
  if (n === 1) return poses[0]
  let x: number
  if (fechado) x = (((u % 1) + 1) % 1) * n
  else x = Math.min(1, Math.max(0, u)) * (n - 1)
  let i = Math.floor(x)
  if (!fechado && i >= n - 1) i = n - 2
  const f = x - i
  const serie = (pega: (p: PoseResolvida) => number) => curva(poses.map(pega), i, f, fechado)
  const a: Record<string, number> = {}
  for (const k of Object.keys(poses[0].a)) a[k] = serie((p) => p.a[k])
  const raiz: Vec = [serie((p) => p.raiz[0]), serie((p) => p.raiz[1])]
  const alvos: Record<string, Vec> = {}
  for (const k of Object.keys(poses[n - 1].alvos)) {
    if (poses.every((p) => p.alvos[k])) alvos[k] = [serie((p) => p.alvos[k][0]), serie((p) => p.alvos[k][1])]
  }
  return { raiz, a, alvos }
}

export function duracao(an: Animacao): number {
  const t = an.tempos
  if (an.modo === 'ciclo') return t.ciclo ?? 1
  return (t.pausaInicial ?? 0) + (t.descida ?? 1) + (t.pausa ?? 0) + (t.subida ?? 1)
}

/** Converte o tempo (s) na posição ao longo das poses: 0 = primeira pose, 1 = última. */
export function fracaoNoTempo(an: Animacao, tempo: number): number {
  const total = duracao(an)
  const t = ((tempo % total) + total) % total
  if (an.modo === 'ciclo') return t / total
  const { pausaInicial = 0, descida = 1, pausa = 0, subida = 1 } = an.tempos
  if (t < pausaInicial) return 0
  if (t < pausaInicial + descida) return suave((t - pausaInicial) / descida)
  if (t < pausaInicial + descida + pausa) return 1
  return 1 - suave((t - pausaInicial - descida - pausa) / subida)
}

const FIXO: Record<PontoFixo, { lado: Lado; tipo: 'pe' | 'ponta' | 'mao' }> = {
  'pe-esquerdo': { lado: 'E', tipo: 'pe' },
  'pe-direito': { lado: 'D', tipo: 'pe' },
  'ponta-pe-esquerdo': { lado: 'E', tipo: 'ponta' },
  'ponta-pe-direito': { lado: 'D', tipo: 'ponta' },
  'mao-esquerda': { lado: 'E', tipo: 'mao' },
  'mao-direita': { lado: 'D', tipo: 'mao' },
}

/** Juntas que cada ponto fixo prende (usado nos testes). */
export function juntasDoFixo(f: PontoFixo): Junta[] {
  const { lado, tipo } = FIXO[f]
  if (tipo === 'pe') return [`tornozelo${lado}`, `pontaPe${lado}`]
  if (tipo === 'ponta') return [`pontaPe${lado}`]
  return [`punho${lado}`, `mao${lado}`]
}

/** Onde o equipamento fica preso, no referencial do tórax (ao longo, para a frente). */
function posicaoNasCostas(vista: Vista, p: Posicoes, torax: number): Vec {
  if (vista !== 'lateral') return soma(p.pescoco, local(torax, -4, 0))
  return soma(p.pescoco, local(torax, -3, -12))
}

export interface AnimacaoPreparada {
  ex: Exercicio
  vista: Vista
  raiz: Junta
  poses: PoseResolvida[]
  fechado: boolean
  total: number
  referencia: Posicoes
  dobra: (art: 'joelho' | 'cotovelo', lado: Lado) => RegraDobra
  /** Polia: distância da roldana até a pegada no começo do movimento (pilha parada embaixo). */
  cabo0?: number
}

export function preparar(ex: Exercicio): AnimacaoPreparada {
  const an = ex.animacao
  const poses = resolverPoses(an, ex.vista)
  const raiz = an.raiz ?? 'quadril'
  const referencia = cinematicaDireta(ex.vista, poses[0].a, raiz, poses[0].raiz)
  for (const [f, pos] of Object.entries(an.apoios ?? {}) as [PontoFixo, Vec][]) {
    const { lado, tipo } = FIXO[f]
    const comp = (para: Junta) => ossos(ex.vista).find((o) => o.para === para)!.comprimento
    if (tipo === 'pe') {
      referencia[`tornozelo${lado}`] = pos
      referencia[`pontaPe${lado}`] = soma(pos, esc(dir(poses[0].a[`pe${lado}`]), comp(`pontaPe${lado}`)))
    } else if (tipo === 'ponta') referencia[`pontaPe${lado}`] = pos
    else {
      referencia[`punho${lado}`] = pos
      referencia[`mao${lado}`] = soma(pos, esc(dir(poses[0].a[`mao${lado}`]), comp(`mao${lado}`)))
    }
  }
  const prep: AnimacaoPreparada = {
    ex,
    vista: ex.vista,
    raiz,
    poses,
    fechado: an.modo === 'ciclo',
    total: duracao(an),
    referencia,
    dobra: (art, lado) => an.dobra?.[`${art}${lado}`] ?? 'natural',
  }
  const polia = an.equipamentos?.find((e) => e.tipo === 'polia')
  if (polia?.pos) {
    // A pilha fica embaixo no ponto do movimento em que a pegada está mais perto da roldana.
    let menor = Infinity
    for (let i = 0; i <= 40; i++) {
      const q = quadroNaFracao(prep, i / 40)
      menor = Math.min(menor, dist(polia.pos, q.equipamentos.find((e) => e.tipo === 'polia')!.pegada!))
    }
    prep.cabo0 = menor
  }
  return prep
}

/** Monta o quadro em uma fração do caminho entre as poses. */
export function quadroNaFracao(prep: AnimacaoPreparada, u: number): Quadro {
  const { vista, raiz, ex } = prep
  const pose = interpolar(prep.poses, u, prep.fechado)
  const a = { ...pose.a }
  let p = cinematicaDireta(vista, a, raiz, pose.raiz)
  const comp = (para: Junta) => ossos(vista).find((o) => o.para === para)!.comprimento

  const equipamentos: Quadro['equipamentos'] = []
  const meioDaMao = (l: Lado) => soma(p[`punho${l}`], esc(dir(a[`mao${l}`]), comp(`mao${l}`) * 0.5))
  const resolverEquip = (eq: Equipamento): Vec[] => {
    if (eq.tipo === 'halteres' && eq.lado) return [meioDaMao(eq.lado)]
    if (eq.presoEm === 'chao') return [eq.pos ?? [150, 285]]
    if (eq.presoEm === 'costas') return [posicaoNasCostas(vista, p, a.torax)]
    if (eq.tipo === 'halteres') return vista === 'lateral' ? [meioDaMao('E'), meioDaMao('D')] : [meioDaMao('D'), meioDaMao('E')]
    const [e, d] = [meioDaMao('E'), meioDaMao('D')]
    return [vista === 'lateral' ? d : esc(soma(e, d), 0.5)]
  }

  // Alvos de cinemática inversa para cada membro.
  const alvos: { membro: 'perna' | 'braco'; lado: Lado; punhoOuTornozelo: Vec }[] = []
  for (const f of prep.ex.animacao.fixos) {
    const { lado, tipo } = FIXO[f]
    const ref = prep.referencia
    if (tipo === 'pe') alvos.push({ membro: 'perna', lado, punhoOuTornozelo: ref[`tornozelo${lado}`] })
    else if (tipo === 'ponta') {
      const alvo = sub(ref[`pontaPe${lado}`], esc(dir(a[`pe${lado}`]), comp(`pontaPe${lado}`)))
      alvos.push({ membro: 'perna', lado, punhoOuTornozelo: alvo })
    } else alvos.push({ membro: 'braco', lado, punhoOuTornozelo: ref[`punho${lado}`] })
  }
  for (const [junta, pos] of Object.entries(pose.alvos)) {
    const lado = junta.endsWith('E') ? 'E' : 'D'
    alvos.push({ membro: junta.startsWith('punho') ? 'braco' : 'perna', lado, punhoOuTornozelo: pos })
  }
  for (const eq of ex.animacao.equipamentos ?? []) {
    if (eq.presoEm === 'costas' && eq.maosNoEquipamento) {
      const [barra] = resolverEquip(eq)
      for (const lado of LADOS) {
        const alvo = sub(barra, esc(dir(a[`mao${lado}`]), comp(`mao${lado}`) * 0.5))
        alvos.push({ membro: 'braco', lado, punhoOuTornozelo: alvo })
      }
    }
  }

  for (const alvo of alvos) {
    const l = alvo.lado
    const [j0, j1, j2, j3] = alvo.membro === 'perna'
      ? ([`quadril${l}`, `joelho${l}`, `tornozelo${l}`, `pontaPe${l}`] as Junta[])
      : ([`ombro${l}`, `cotovelo${l}`, `punho${l}`, `mao${l}`] as Junta[])
    if ([j1, j2, j3].includes(raiz)) continue // o membro já está preso pela raiz
    const [n1, n2, n3] = alvo.membro === 'perna' ? ['coxa', 'canela', 'pe'] : ['braco', 'antebraco', 'mao']
    const art = alvo.membro === 'perna' ? 'joelho' : 'cotovelo'
    const regra = prep.dobra(art, l)
    const r = ik2(p[j0], alvo.punhoOuTornozelo, comp(j1), comp(j2), (meio, fim) =>
      folgaDobra(vista, art, l, regra, p[j0], meio, fim))
    a[`${n1}${l}`] = r.a1
    a[`${n2}${l}`] = r.a2
    const novo = { ...p }
    novo[j1] = soma(p[j0], esc(dir(r.a1), comp(j1)))
    novo[j2] = soma(novo[j1], esc(dir(r.a2), comp(j2)))
    novo[j3] = soma(novo[j2], esc(dir(a[`${n3}${l}`]), comp(j3)))
    p = novo
  }

  for (const eq of ex.animacao.equipamentos ?? []) {
    for (const pos of resolverEquip(eq)) {
      const item: Quadro['equipamentos'][number] = { tipo: eq.tipo, pos, raio: eq.raio, parado: eq.presoEm === 'chao' }
      if (eq.pecas) {
        const ponto = (x: PontoPeca): Vec => {
          if (Array.isArray(x)) return x
          const [dx, dy] = x.desloc ?? [0, 0]
          if (!x.eixo) return soma(p[x.junta], [dx, dy])
          const u = esc(sub(p[x.eixo], p[x.junta]), 1 / dist(p[x.eixo], p[x.junta]))
          return soma(p[x.junta], soma(esc(u, dx), esc([-u[1], u[0]], dy)))
        }
        item.pecas = eq.pecas.map((pc) => ({ a: ponto(pc.de), b: pc.ate ? ponto(pc.ate) : undefined, r: pc.r, cor: pc.cor ?? 'escuro' }))
        item.naFrente = eq.naFrente
      }
      if (eq.tipo === 'polia') {
        // O cabo tem comprimento fixo: o quanto a pegada se afasta da roldana é o quanto a pilha sobe.
        const pegada = meioDaMao('D')
        item.pegada = pegada
        item.curso = Math.max(0, dist(pos, pegada) - (prep.cabo0 ?? dist(pos, pegada)))
        item.assento = eq.assento
        item.apoioJoelhos = eq.apoioJoelhos
      }
      equipamentos.push(item)
    }
  }
  return { posicoes: p, angulos: a, equipamentos, fase: u }
}

export function quadroNoTempo(prep: AnimacaoPreparada, tempo: number): Quadro {
  return quadroNaFracao(prep, fracaoNoTempo(prep.ex.animacao, tempo))
}
