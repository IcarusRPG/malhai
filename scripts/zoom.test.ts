// Quadros grandes para inspeção.
// ZOOM_EX=id ZOOM_U=0,1 ZOOM_DESTAQUE=0|1   ou   ZOOM_LISTA="id@u,id@u" (com destaque)
import { mkdirSync, writeFileSync } from 'node:fs'
import { test } from 'vitest'
import { preparar, quadroNaFracao } from '../src/boneco/animacao'
import { cenaParaSvg, montarCena } from '../src/boneco/desenho'
import { porId } from '../src/exercicios'

test('zoom', () => {
  mkdirSync('shots', { recursive: true })
  const pares = process.env.ZOOM_LISTA
    ? process.env.ZOOM_LISTA.split(',').map((s) => { const [id, u] = s.split('@'); return { id, u: Number(u), d: true } })
    : (process.env.ZOOM_U ?? '0,1').split(',').map((u) => ({ id: process.env.ZOOM_EX ?? 'agachamento-barra', u: Number(u), d: process.env.ZOOM_DESTAQUE === '1' }))
  const tamanho = Number(process.env.ZOOM_TAM ?? 640)
  const svgs = pares.map(({ id, u, d }) => {
    const ex = porId(id)!
    return cenaParaSvg(montarCena(ex, quadroNaFracao(preparar(ex), u), { destacar: d }), { tamanho })
  })
  writeFileSync('shots/zoom.html', `<!doctype html><style>body{margin:0;background:#0E0F12;display:flex;flex-wrap:wrap;width:1280px}</style>${svgs.join('')}`)
})
