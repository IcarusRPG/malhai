// Motor único de animação: transforma os dados de um exercício em um quadro (posição de cada junta)
// para qualquer instante. Nenhum exercício tem código próprio aqui.
import {
  PE_PLANO, cinematicaDireta, dir, esc, folgaDobra, ik2, local, ossos, soma, sub,
} from './esqueleto'
import type {
  Animacao, Equipamento, Exercicio, Junta, Lado, PontoFixo, Pose, Posicoes, Quadro, RegraDobra, Vec, Vista,
} from './tipos'

const LADOS: Lado[] = ['E', 'D']
const BILATERAIS = ['braco', 'antebraco', 'mao', 'coxa', 'canela', 'pe'] as const

function anguloPadrao(vista: Vista): Record<string, number> {
  const base: Record<string, number> = { tronco: -90, torax: -90, cabeca: -90 }
  for (const l of LADOS) {
    // Na vista frontal o lado direito da pessoa fica à esquerda da tela.
    const fora = vista === 'frontal' ? (l === 'D' ? 1 : -1) : 0
    base[`braco${l}`] = 90 + 5 * fora
    base[`antebraco${l}`] = 90 + 3 * fora
    base[`mao${l}`] = 90 + 3 * fora
    base[`coxa${l}`] = 90
    base[`canela${l}`] = 90
    base[`pe${l}`] = vista === 'lateral' ? PE_PLANO : 90 + 12 * fora
  }
  return base
}

interface PoseResolvida { raiz: Vec; a: Record<string, number> }

function resolverPoses(an: Animacao, vista: Vista): PoseResolvida[] {
  let anterior: PoseResolvida = { raiz: [150, 180], a: anguloPadrao(vista) }
  return an.poses.map((p: Pose) => {
    const a = { ...anterior.a }
    for (const [k, v] of Object.entries(p.angulos ?? {})) {
      if ((BILATERAIS as readonly string[]).includes(k)) for (const l of LADOS) a[`${k}${l}`] = v as number
    }
    for (const [k, v] of Object.entries(p.angulos ?? {})) {
      if (!(BILATERAIS as readonly string[]).includes(k)) a[k] = v as number
    }
    anterior = { raiz: p.raiz ?? anterior.raiz, a }
    return anterior
  })
}

/** Aceleração e desaceleração suaves. */
export const suave = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)))

const catmull = (p0: number, p1: number, p2: number, p3: number, f: number) =>
  0.5 * (2 * p1 + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f)

function interpolar(poses: PoseResolvida[], u: number, fechado: boolean): PoseResolvida {
  const n = poses.length
  if (n === 1) return poses[0]
  let x: number
  const pega = (i: number) => (fechado ? poses[((i % n) + n) % n] : poses[Math.min(n - 1, Math.max(0, i))])
  if (fechado) x = (((u % 1) + 1) % 1) * n
  else x = Math.min(1, Math.max(0, u)) * (n - 1)
  let i = Math.floor(x)
  if (!fechado && i >= n - 1) i = n - 2
  const f = x - i
  const [p0, p1, p2, p3] = [pega(i - 1), pega(i), pega(i + 1), pega(i + 2)]
  const a: Record<string, number> = {}
  for (const k of Object.keys(p1.a)) a[k] = catmull(p0.a[k], p1.a[k], p2.a[k], p3.a[k], f)
  const raiz: Vec = [
    catmull(p0.raiz[0], p1.raiz[0], p2.raiz[0], p3.raiz[0], f),
    catmull(p0.raiz[1], p1.raiz[1], p2.raiz[1], p3.raiz[1], f),
  ]
  return { raiz, a }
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
  if (vista === 'frontal') return soma(p.pescoco, local(torax, -4, 0))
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
  return {
    ex,
    vista: ex.vista,
    raiz,
    poses,
    fechado: an.modo === 'ciclo',
    total: duracao(an),
    referencia,
    dobra: (art, lado) => an.dobra?.[`${art}${lado}`] ?? 'natural',
  }
}

/** Monta o quadro em uma fração do caminho entre as poses. */
export function quadroNaFracao(prep: AnimacaoPreparada, u: number): Quadro {
  const { vista, raiz, ex } = prep
  const pose = interpolar(prep.poses, u, prep.fechado)
  const a = { ...pose.a }
  let p = cinematicaDireta(vista, a, raiz, pose.raiz)
  const comp = (para: Junta) => ossos(vista).find((o) => o.para === para)!.comprimento

  const equipamentos: Quadro['equipamentos'] = []
  const resolverEquip = (eq: Equipamento) => {
    if (eq.presoEm === 'costas') return posicaoNasCostas(vista, p, a.torax)
    const meio = (l: Lado) => soma(p[`punho${l}`], esc(dir(a[`mao${l}`]), comp(`mao${l}`) * 0.5))
    const [e, d] = [meio('E'), meio('D')]
    return vista === 'lateral' ? d : esc(soma(e, d), 0.5)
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
  for (const eq of ex.animacao.equipamentos ?? []) {
    if (eq.presoEm === 'costas' && eq.maosNoEquipamento) {
      const barra = resolverEquip(eq)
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

  for (const eq of ex.animacao.equipamentos ?? []) equipamentos.push({ tipo: eq.tipo, pos: resolverEquip(eq) })
  return { posicoes: p, angulos: a, equipamentos }
}

export function quadroNoTempo(prep: AnimacaoPreparada, tempo: number): Quadro {
  return quadroNaFracao(prep, fracaoNoTempo(prep.ex.animacao, tempo))
}
