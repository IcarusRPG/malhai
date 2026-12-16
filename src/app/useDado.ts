import { useEffect, useState } from 'react'
import { ler, ouvir, type Dados } from '../dados/armazenamento'

/** Lê um dado salvo e atualiza a tela quando ele muda. */
export function useDado<K extends keyof Dados>(chave: K): Dados[K] | null {
  const [valor, setValor] = useState(() => ler(chave))
  useEffect(() => ouvir(() => setValor(ler(chave))), [chave])
  return valor
}

/** Relógio que atualiza a tela enquanto ativo. Usa o horário do aparelho, então não atrasa em segundo plano. */
export function useAgora(ativo: boolean, intervalo = 250) {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    if (!ativo) return
    setAgora(Date.now())
    const id = setInterval(() => setAgora(Date.now()), intervalo)
    const voltar = () => setAgora(Date.now())
    document.addEventListener('visibilitychange', voltar)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', voltar)
    }
  }, [ativo, intervalo])
  return agora
}

/** Mantém a tela acesa enquanto ativo, quando o aparelho permite. */
export function useTelaAcesa(ativo: boolean) {
  useEffect(() => {
    if (!ativo || !('wakeLock' in navigator)) return
    let trava: WakeLockSentinel | null = null
    let cancelado = false
    const pedir = async () => {
      try {
        trava = await navigator.wakeLock.request('screen')
        if (cancelado) void trava.release()
      } catch {
        // Sem permissão ou sem bateria suficiente: segue sem travar a tela.
      }
    }
    const aoVoltar = () => { if (document.visibilityState === 'visible') void pedir() }
    void pedir()
    document.addEventListener('visibilitychange', aoVoltar)
    return () => {
      cancelado = true
      document.removeEventListener('visibilitychange', aoVoltar)
      void trava?.release()
    }
  }, [ativo])
}
