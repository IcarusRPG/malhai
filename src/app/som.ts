// Aviso sonoro e vibração, que a pessoa pode desligar.
import { PREFERENCIAS_PADRAO, ler } from '../dados/armazenamento'

let contexto: AudioContext | null = null

function bip(frequencia: number, duracao: number) {
  try {
    contexto ??= new AudioContext()
    const osc = contexto.createOscillator()
    const ganho = contexto.createGain()
    osc.frequency.value = frequencia
    ganho.gain.setValueAtTime(0.25, contexto.currentTime)
    ganho.gain.exponentialRampToValueAtTime(0.001, contexto.currentTime + duracao)
    osc.connect(ganho).connect(contexto.destination)
    osc.start()
    osc.stop(contexto.currentTime + duracao)
  } catch {
    // Sem áudio disponível.
  }
}

/** Libera o áudio no primeiro toque (exigência dos navegadores). */
export function prepararSom() {
  try {
    contexto ??= new AudioContext()
    void contexto.resume()
  } catch {
    // Sem áudio disponível.
  }
}

export function avisar(tipo: 'fim' | 'troca' | 'contagem') {
  const prefs = ler('preferencias') ?? PREFERENCIAS_PADRAO
  if (prefs.som) {
    if (tipo === 'fim') { bip(880, 0.18); setTimeout(() => bip(1175, 0.3), 200) }
    else if (tipo === 'troca') bip(988, 0.25)
    else bip(660, 0.08)
  }
  if (prefs.vibracao && 'vibrate' in navigator) {
    navigator.vibrate(tipo === 'fim' ? [200, 100, 300] : tipo === 'troca' ? 250 : 60)
  }
}
