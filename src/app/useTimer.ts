import { useEffect, useRef } from 'react'
import { avisar, eventosDoTimer } from './som'

/**
 * Toca a contagem, a metade e o fim de um timer pelo relógio do aparelho.
 * `fim` indefinido: timer parado. `aoTerminar` roda uma vez quando o fim passa (com o atraso em ms).
 * O fim toca uma vez só, mesmo ao voltar para o app muito depois.
 */
export function useTimerSonoro(fim: number | undefined, duracaoMs: number, agora: number, aoTerminar: (atrasoMs: number) => void, tocarFim = true) {
  const antes = useRef<number | null>(null)
  const ultimoFim = useRef<number | undefined>(undefined)
  useEffect(() => {
    if (fim === undefined) { antes.current = null; return }
    // Timer novo: começa a contar de agora. Ao recarregar com o fim já vencido, toca o fim uma vez.
    if (ultimoFim.current !== fim || antes.current === null) {
      ultimoFim.current = fim
      antes.current = Math.min(Date.now(), fim - 1) - 1
    }
    const eventos = eventosDoTimer(fim, duracaoMs, antes.current, agora)
    antes.current = agora
    for (const e of eventos) {
      if (e === 'fim') {
        if (tocarFim) avisar('fim')
        aoTerminar(agora - fim)
      } else avisar(e)
    }
  })
}
