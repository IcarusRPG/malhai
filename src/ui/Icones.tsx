// Ícones em SVG de traço simples.
import type { ReactNode } from 'react'

function Icone({ children, tamanho = 24 }: { children: ReactNode; tamanho?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={tamanho} height={tamanho} aria-hidden="true" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  )
}

export const IconeVoltar = () => <Icone><path d="M15 5l-7 7 7 7" /></Icone>
export const IconeCalendario = () => <Icone><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></Icone>
export const IconeBiblioteca = () => <Icone><rect x="4" y="4" width="6.5" height="6.5" rx="2" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="2" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="2" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2" /></Icone>
export const IconeCronometro = () => <Icone><circle cx="12" cy="13.5" r="7" /><path d="M12 13.5V10M10 3h4M18 7l1.5-1.5" /></Icone>
export const IconePessoa = () => <Icone><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" /></Icone>
export const IconeBusca = () => <Icone><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.5-4.5" /></Icone>
export const IconeMais = () => <Icone><path d="M12 5v14M5 12h14" /></Icone>
export const IconeMenos = () => <Icone><path d="M5 12h14" /></Icone>
export const IconeCheck = () => <Icone><path d="M5 12.5l4.5 4.5L19 7.5" /></Icone>
export const IconeTrocar = () => <Icone><path d="M4 8h13l-3-3M20 16H7l3 3" /></Icone>
export const IconeLista = () => <Icone><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" /></Icone>
export const IconeAlerta = () => <Icone><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17h.01" /></Icone>
export const IconeFechar = () => <Icone><path d="M6 6l12 12M18 6L6 18" /></Icone>
export const IconePlay = () => <Icone><path d="M8 5.5v13l10.5-6.5z" /></Icone>
export const IconePausa = () => <Icone><path d="M8.5 5.5v13M15.5 5.5v13" /></Icone>
export const IconeEstrela = ({ cheia = false }: { cheia?: boolean }) => (
  <Icone><path d="M12 3.8l2.5 5.1 5.6.8-4 3.9.9 5.6-5-2.6-5 2.6.9-5.6-4-3.9 5.6-.8z" fill={cheia ? 'currentColor' : 'none'} /></Icone>
)
export const IconeSubir = () => <Icone><path d="M6 15l6-6 6 6" /></Icone>
export const IconeDescer = () => <Icone><path d="M6 9l6 6 6-6" /></Icone>
export const IconeCopiar = () => <Icone><rect x="8" y="8" width="12" height="12" rx="2.5" /><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" /></Icone>
export const IconeLixo = () => <Icone><path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13" /></Icone>
export const IconeArrastar = () => <Icone><path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" /></Icone>
export const IconeLapis = () => <Icone><path d="M4 20l1-4.5L15.5 5l3.5 3.5L8.5 19z" /><path d="M13.5 7l3.5 3.5" /></Icone>
export const IconeDesfazer = () => <Icone><path d="M9 7L4.5 11.5 9 16" /><path d="M5 11.5h9a5 5 0 0 1 0 10h-3" /></Icone>
export const IconeAjuda = () => <Icone><path d="M12 3l1.8 4.7L18.5 9l-4.7 1.8L12 15.5l-1.8-4.7L5.5 9l4.7-1.3z" /><path d="M18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z" /></Icone>
export const IconeSom = () => <Icone><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></Icone>
export const IconeCorrente = () => <Icone><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></Icone>
