// Enquadramento: recorta a área do desenho em volta de todo o movimento, para o boneco
// aparecer grande. É calculado uma vez por exercício, então a câmera não balança.
import { quadroNoTempo, type AnimacaoPreparada } from './animacao'
import { AREA } from './esqueleto'
import { RAIO_JUNTA } from './desenho'
import type { Junta } from './tipos'

export interface Caixa { x: number; y: number; w: number; h: number }

export function enquadramento(prep: AnimacaoPreparada, proporcao: number, margem = 12): Caixa {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, AREA.chao + 4]
  for (let i = 0; i < 48; i++) {
    const q = quadroNoTempo(prep, (prep.total * i) / 48)
    for (const [j, [x, y]] of Object.entries(q.posicoes) as [Junta, [number, number]][]) {
      const r = RAIO_JUNTA[j] + 3
      x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r)
    }
    for (const eq of q.equipamentos) {
      x0 = Math.min(x0, eq.pos[0] - 22); x1 = Math.max(x1, eq.pos[0] + 22); y0 = Math.min(y0, eq.pos[1] - 22)
    }
  }
  x0 -= margem; x1 += margem; y0 -= margem
  let w = x1 - x0
  let h = y1 - y0
  if (w / h < proporcao) {
    const novo = h * proporcao
    x0 -= (novo - w) / 2
    w = novo
  } else {
    const novo = w / proporcao
    y0 -= novo - h
    h = novo
  }
  return { x: x0, y: y0, w, h }
}
