// Busca sem acento por nome, músculo e equipamento, com nomes alternativos usados nas academias.
import { EQUIPAMENTOS, type ItemCatalogo } from '.'

export const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/** Nome alternativo → trecho do nome no catálogo. Todos em minúsculas e sem acento. */
export const SINONIMOS: Record<string, string[]> = {
  pulldown: ['puxada'], 'lat pulldown': ['puxada'], puxador: ['puxada'], pulley: ['puxada', 'polia'],
  stiff: ['terra romeno'], rdl: ['terra romeno'], 'romanian deadlift': ['terra romeno'],
  'hip thrust': ['elevacao pelvica'], 'glute bridge': ['ponte de gluteos'], ponte: ['ponte de gluteos'],
  deadlift: ['levantamento terra'], terra: ['levantamento terra'],
  squat: ['agachamento'], 'goblet': ['goblet'], bulgaro: ['bulgaro'],
  'bench press': ['supino'], bench: ['supino'], supino: ['supino'],
  'leg press': ['leg press'], 'leg extension': ['extensora'], extensora: ['extensora'], 'leg curl': ['flexora'], flexora: ['flexora'],
  'peck deck': ['voador'], 'pec deck': ['voador'], fly: ['crucifixo', 'voador'], crucifixo: ['crucifixo', 'voador'],
  crossover: ['crossover'], 'pull up': ['barra fixa'], 'pullup': ['barra fixa'], 'chin up': ['barra fixa'], barra: ['barra'],
  dip: ['mergulho', 'paralelas'], dips: ['mergulho', 'paralelas'],
  plank: ['prancha'], crunch: ['abdominal'], abs: ['abdominal'], lunge: ['afundo'], passada: ['afundo'],
  curl: ['rosca'], 'hammer curl': ['rosca martelo'], row: ['remada'], remo: ['remada', 'remo'],
  'calf raise': ['panturrilha'], gemeos: ['panturrilha'], 'push up': ['flexao'], pushup: ['flexao'],
  shrug: ['encolhimento'], 'face pull': ['puxada para o rosto'], 'farmer walk': ['caminhada do fazendeiro'],
  'kettlebell swing': ['balanco com kettlebell'], swing: ['balanco'], 'mountain climber': ['escalador'],
  'bird dog': ['perdigueiro'], 'dead bug': ['inseto morto'], superman: ['super-homem'],
  'skull crusher': ['triceps testa'], 'jumping jack': ['polichinelo'], eliptico: ['eliptico'], elliptical: ['eliptico'],
  'lateral raise': ['elevacao lateral'], 'shoulder press': ['desenvolvimento'], 'military press': ['desenvolvimento'],
  'step up': ['subida no banco'], 'wall sit': ['agachamento isometrico'], cadeirinha: ['agachamento isometrico'],
  abdutora: ['abdutora'], adutora: ['adutora'], triceps: ['triceps'], biceps: ['rosca', 'biceps'],
}

/** Texto onde a busca procura: nome, músculo, equipamento e músculos do arquivo do exercício. */
export function textoDeBusca(i: ItemCatalogo, extras: string[] = []): string {
  return semAcento([i.nome, i.grupoPrincipal, ...i.equipamento.map((e) => EQUIPAMENTOS[e]), ...extras].join(' '))
}

/** Termos equivalentes à busca: ela mesma e o que os nomes alternativos indicam. */
export function termosDaBusca(busca: string): string[] {
  const b = semAcento(busca)
  if (!b) return []
  const termos = [b]
  for (const [alt, alvos] of Object.entries(SINONIMOS)) {
    if (b.includes(alt) || (alt.length >= 4 && alt.startsWith(b) && b.length >= 4)) termos.push(...alvos)
  }
  return [...new Set(termos)]
}

export const combina = (texto: string, termos: string[]) => termos.length === 0 || termos.some((t) => texto.includes(t))
