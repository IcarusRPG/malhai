// Sons e vibração do treino, feitos por código (sem arquivo baixado). A pessoa escolhe o som, o volume,
// a contagem e a voz no Perfil. O antigo "Aviso sonoro" continua desligando todos os sons.
import { PREFERENCIAS_PADRAO, ler } from '../dados/armazenamento'
import type { Preferencias, SomFim, Volume } from '../treino/tipos'

type Nota = { f: number; em: number; dur: number; onda: OscillatorType; vol: number }

export const SONS_FIM: Record<SomFim, Nota[]> = {
  sino: [0, 0.42].flatMap((em) => [
    { f: 988, em, dur: 0.9, onda: 'sine' as const, vol: 0.7 },
    { f: 1976, em, dur: 0.6, onda: 'sine' as const, vol: 0.35 },
    { f: 2960, em, dur: 0.35, onda: 'triangle' as const, vol: 0.2 },
  ]),
  apito: [
    { f: 2350, em: 0, dur: 0.22, onda: 'square', vol: 0.35 },
    { f: 2350, em: 0.3, dur: 0.7, onda: 'square', vol: 0.35 },
  ],
  buzina: [
    { f: 440, em: 0, dur: 0.8, onda: 'sawtooth', vol: 0.4 },
    { f: 554, em: 0, dur: 0.8, onda: 'sawtooth', vol: 0.4 },
  ],
}

export const NOME_SOM: Record<SomFim, string> = { sino: 'Sino', apito: 'Apito', buzina: 'Buzina' }

/** Sons dos outros eventos. */
const SONS: Record<'contagem' | 'esforco' | 'descanso' | 'metade' | 'conquista', Nota[]> = {
  contagem: [{ f: 1046, em: 0, dur: 0.09, onda: 'sine', vol: 0.45 }],
  esforco: [{ f: 784, em: 0, dur: 0.16, onda: 'triangle', vol: 0.6 }, { f: 1175, em: 0.18, dur: 0.28, onda: 'triangle', vol: 0.6 }],
  descanso: [{ f: 1175, em: 0, dur: 0.16, onda: 'triangle', vol: 0.55 }, { f: 784, em: 0.18, dur: 0.28, onda: 'triangle', vol: 0.55 }],
  metade: [{ f: 880, em: 0, dur: 0.18, onda: 'sine', vol: 0.25 }],
  conquista: [523, 659, 784, 1046].map((f, i) => ({ f, em: i * 0.14, dur: i === 3 ? 0.6 : 0.16, onda: 'triangle' as const, vol: 0.55 })),
}

const VIBRACAO: Record<Evento, number | number[] | undefined> = {
  contagem: 60, fim: [400, 120, 400], esforco: 250, descanso: [120, 80, 120], metade: undefined, conquista: [200, 100, 200, 100, 500],
}

export const VOLUME: Record<Volume, number> = { baixo: 0.35, medio: 0.65, alto: 1 }

export type Evento = 'contagem' | 'fim' | 'esforco' | 'descanso' | 'metade' | 'conquista'

export const preferencias = (): Required<Preferencias> => ({
  somFim: 'sino', volume: 'alto', contagem: true, voz: false, ...PREFERENCIAS_PADRAO, ...(ler('preferencias') ?? {}),
} as Required<Preferencias>)

// ---------- Áudio ----------

let contexto: AudioContext | null = null
let saida: AudioNode | null = null

function audio(): AudioContext | null {
  try {
    if (!contexto) {
      contexto = new AudioContext()
      // Compressor: deixa o som forte sem distorcer quando as notas se somam.
      const comp = contexto.createDynamicsCompressor()
      comp.threshold.value = -12
      comp.knee.value = 6
      comp.ratio.value = 8
      comp.attack.value = 0.003
      comp.release.value = 0.15
      comp.connect(contexto.destination)
      saida = comp
    }
    // Suspenso (tela bloqueada, outro app) ou interrompido (ligação no iPhone): tenta retomar antes de tocar.
    if (contexto.state !== 'running') void contexto.resume()
    return contexto
  } catch {
    return null
  }
}

/** Toca as notas agendadas pelo relógio do áudio. Sobe em 10 ms, segura e só depois abaixa (o sino cai desde o começo). */
function tocar(notas: Nota[], volume: number, cai = false) {
  const ctx = audio()
  if (!ctx || !saida) return
  const t0 = ctx.currentTime + 0.02
  for (const n of notas) {
    const osc = ctx.createOscillator()
    const ganho = ctx.createGain()
    osc.type = n.onda
    osc.frequency.value = n.f
    const ini = t0 + n.em
    const fim = ini + n.dur
    const pico = Math.max(0.0001, n.vol * volume)
    ganho.gain.setValueAtTime(0.0001, ini)
    ganho.gain.linearRampToValueAtTime(pico, ini + 0.01)
    if (cai) ganho.gain.exponentialRampToValueAtTime(0.0001, fim)
    else {
      ganho.gain.setValueAtTime(pico, ini + Math.max(0.01, n.dur * 0.6))
      ganho.gain.exponentialRampToValueAtTime(0.0001, fim)
    }
    osc.connect(ganho).connect(saida)
    osc.start(ini)
    osc.stop(fim + 0.02)
  }
}

/** Libera o áudio no primeiro toque (exigência dos navegadores) e pede para abaixar a música em vez de pará-la. */
export function prepararSom() {
  audio()
  try {
    const sessao = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
    if (sessao) sessao.type = 'transient'
  } catch {
    // Navegador sem audioSession: segue normal.
  }
}

// Ao voltar para o app, o áudio pode ter ficado suspenso.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && contexto && contexto.state !== 'running') void contexto.resume()
  })
}

export const vibracaoSuportada = () => typeof navigator !== 'undefined' && 'vibrate' in navigator

/** Toca um evento conforme as preferências. */
export function avisar(evento: Evento) {
  const p = preferencias()
  if (evento === 'contagem' && !p.contagem) return
  if (p.som) {
    const volume = VOLUME[p.volume]
    if (evento === 'fim') tocar(SONS_FIM[p.somFim], volume, p.somFim === 'sino')
    else tocar(SONS[evento], volume)
  }
  const v = VIBRACAO[evento]
  if (p.vibracao && v !== undefined && vibracaoSuportada()) navigator.vibrate(v)
}

/** Para o botão "Ouvir" do Perfil. */
export function ouvirSom(som: SomFim, volume: Volume) {
  prepararSom()
  tocar(SONS_FIM[som], VOLUME[volume], som === 'sino')
}

// ---------- Voz ----------

/** Voz em português do próprio aparelho, se houver. */
export function vozPortugues(): SpeechSynthesisVoice | undefined {
  if (typeof speechSynthesis === 'undefined') return undefined
  const vozes = speechSynthesis.getVoices()
  return vozes.find((v) => v.lang.toLowerCase() === 'pt-br') ?? vozes.find((v) => v.lang.toLowerCase().startsWith('pt'))
}

/** Fala o texto, se a pessoa ligou a voz e o aparelho tem voz em português. */
export function falar(texto: string) {
  const p = preferencias()
  const voz = vozPortugues()
  if (!p.som || !p.voz || !voz) return
  const fala = new SpeechSynthesisUtterance(texto)
  fala.voice = voz
  fala.lang = voz.lang
  fala.volume = VOLUME[p.volume]
  speechSynthesis.cancel()
  speechSynthesis.speak(fala)
}

// ---------- Eventos de um timer (função pura, testada) ----------

export type EventoTimer = 'contagem' | 'fim' | 'metade'

/**
 * Eventos de um timer que aconteceram entre a última conferência (`antes`) e `agora`.
 * - Contagem nos 3 últimos segundos e o fim no fim.
 * - Metade do tempo só em timers de 40 s ou mais.
 * - Se o fim ficou para trás (app em segundo plano ou tela bloqueada), só o fim toca, uma vez.
 * - Se várias contagens ficaram para trás, toca só a última: nunca uma rajada de sons.
 */
export function eventosDoTimer(fim: number, duracaoMs: number, antes: number, agora: number): EventoTimer[] {
  if (agora <= antes) return []
  const passou = (t: number) => antes < t && t <= agora
  if (passou(fim)) return ['fim']
  const marcas: [number, EventoTimer][] = [[fim - 3000, 'contagem'], [fim - 2000, 'contagem'], [fim - 1000, 'contagem']]
  if (duracaoMs >= 40000) marcas.unshift([fim - duracaoMs / 2, 'metade'])
  const cruzadas = marcas.filter(([t]) => passou(t))
  return cruzadas.length ? [cruzadas[cruzadas.length - 1][1]] : []
}

/** Texto para quem volta ao app depois do fim: "O descanso acabou há 12 s". */
export function textoAtraso(oque: string, fim: number, agora: number): string {
  const s = Math.round((agora - fim) / 1000)
  if (s < 3) return ''
  return s < 60 ? `${oque} acabou há ${s} s` : `${oque} acabou há ${Math.floor(s / 60)} min`
}

/** Fase do HIIT, em segundos desde o começo. */
export interface FaseSom { tipo: 'preparo' | 'esforco' | 'descanso'; inicio: number; fim: number }

/**
 * Eventos do HIIT entre `antes` e `agora` (ms desde o começo).
 * O fim de uma fase já é o som da próxima (esforço sobe, descanso desce): os dois nunca tocam juntos.
 * O fim da última fase toca o som de fim. Contagem 3, 2, 1 e metade (esforço de 40 s ou mais) como nos outros timers.
 */
export function eventosDoHiit(fases: FaseSom[], antes: number, agora: number): Evento[] {
  if (agora <= antes) return []
  const cruzadas = fases.filter((f) => antes < f.fim * 1000 && f.fim * 1000 <= agora)
  if (cruzadas.length) {
    const ultima = cruzadas[cruzadas.length - 1]
    const proxima = fases[fases.indexOf(ultima) + 1]
    return [!proxima ? 'fim' : proxima.tipo === 'esforco' ? 'esforco' : 'descanso']
  }
  const atual = fases.find((f) => agora < f.fim * 1000)
  if (!atual) return []
  const dur = atual.tipo === 'esforco' ? (atual.fim - atual.inicio) * 1000 : 0
  return eventosDoTimer(atual.fim * 1000, dur, antes, agora).filter((e) => e !== 'fim')
}
