// Rotas pelo hash (#/semana), que funcionam no GitHub Pages e offline sem configurar o servidor.
import { useEffect, useState } from 'react'

const lerHash = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent)

export function useRota(): string[] {
  const [rota, setRota] = useState(lerHash)
  useEffect(() => {
    const mudou = () => {
      setRota(lerHash())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', mudou)
    return () => window.removeEventListener('hashchange', mudou)
  }, [])
  return rota
}

export function navegar(caminho: string, substituir = false) {
  const hash = `#/${caminho}`
  if (substituir) {
    history.replaceState(null, '', hash)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  } else location.hash = hash
}
