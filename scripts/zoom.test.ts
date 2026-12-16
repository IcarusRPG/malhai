// Um quadro grande para inspeção: ZOOM_EX=id ZOOM_U=0..1 ZOOM_DESTAQUE=0|1
import { mkdirSync, writeFileSync } from 'node:fs'
import { test } from 'vitest'
import { preparar, quadroNaFracao } from '../src/boneco/animacao'
import { cenaParaSvg, montarCena } from '../src/boneco/desenho'
import { porId } from '../src/exercicios'

test('zoom', () => {
  mkdirSync('shots', { recursive: true })
  const ex = porId(process.env.ZOOM_EX ?? 'agachamento-barra')!
  const prep = preparar(ex)
  const us = (process.env.ZOOM_U ?? '0,1').split(',').map(Number)
  const svgs = us.map((u) => cenaParaSvg(montarCena(ex, quadroNaFracao(prep, u), { destacar: process.env.ZOOM_DESTAQUE === '1' }), { tamanho: 640 }))
  writeFileSync('shots/zoom.html', `<!doctype html><style>body{margin:0;background:#0E0F12;display:flex}</style>${svgs.join('')}`)
})
