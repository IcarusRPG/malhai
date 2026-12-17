// Componentes visuais reaproveitados pelas telas.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { navegar } from '../app/rota'
import {
  IconeBiblioteca, IconeCalendario, IconeCronometro, IconeFechar, IconeMais, IconeMenos, IconePessoa, IconeVoltar,
} from './Icones'

export const AVISO_PROFISSIONAL = 'O Malhaí não substitui a orientação de um profissional.'

export function Pagina({ titulo, voltar, nav, rodape = false, children, acao }: {
  titulo?: string
  /** Caminho para o botão de voltar. */
  voltar?: string
  nav?: 'semana' | 'biblioteca' | 'hiit' | 'perfil' | false
  rodape?: boolean
  acao?: ReactNode
  children: ReactNode
}) {
  return (
    <div className={`pagina${nav !== undefined && nav !== false ? ' com-nav' : ''}`}>
      {(titulo || voltar) && (
        <header className="cabecalho">
          {voltar !== undefined && (
            <button type="button" className="botao-voltar" onClick={() => navegar(voltar)} aria-label="Voltar">
              <IconeVoltar />
            </button>
          )}
          {titulo && <h1>{titulo}</h1>}
          {acao && <div className="cabecalho-acao">{acao}</div>}
        </header>
      )}
      <main>{children}</main>
      {rodape && <footer className="rodape">{AVISO_PROFISSIONAL}</footer>}
      {nav !== undefined && nav !== false && <NavInferior atual={nav} />}
    </div>
  )
}

function NavInferior({ atual }: { atual: string }) {
  const itens = [
    { id: 'semana', rotulo: 'Semana', icone: <IconeCalendario /> },
    { id: 'biblioteca', rotulo: 'Exercícios', icone: <IconeBiblioteca /> },
    { id: 'hiit', rotulo: 'HIIT', icone: <IconeCronometro /> },
    { id: 'perfil', rotulo: 'Perfil', icone: <IconePessoa /> },
  ]
  return (
    <nav className="nav-inferior" aria-label="Principal">
      {itens.map((i) => (
        <a key={i.id} href={`#/${i.id}`} aria-current={atual === i.id ? 'page' : undefined}>
          {i.icone}
          <span>{i.rotulo}</span>
        </a>
      ))}
    </nav>
  )
}

export function Botao({ children, variante = 'principal', grande, ...props }: {
  variante?: 'principal' | 'secundario' | 'texto' | 'perigo'
  grande?: boolean
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...props} className={`botao botao-${variante}${grande ? ' botao-grande' : ''} ${props.className ?? ''}`}>
      {children}
    </button>
  )
}

/** Painel sobreposto (passos, erros, troca de exercício, confirmações). */
export function Folha({ aberta, titulo, aoFechar, children }: {
  aberta: boolean; titulo: string; aoFechar: () => void; children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (aberta && !d.open) d.showModal()
    if (!aberta && d.open) d.close()
  }, [aberta])
  return (
    <dialog ref={ref} className="folha" aria-labelledby={id} onClose={aoFechar}
      onClick={(e) => { if (e.target === ref.current) aoFechar() }}>
      <div className="folha-conteudo">
        <div className="folha-topo">
          <h2 id={id}>{titulo}</h2>
          <button type="button" className="botao-icone-simples" onClick={aoFechar} aria-label="Fechar"><IconeFechar /></button>
        </div>
        {aberta && children}
      </div>
    </dialog>
  )
}

export function Confirmar({ aberta, titulo, texto, confirmar, perigo, aoConfirmar, aoFechar }: {
  aberta: boolean; titulo: string; texto: string; confirmar: string; perigo?: boolean
  aoConfirmar: () => void; aoFechar: () => void
}) {
  return (
    <Folha aberta={aberta} titulo={titulo} aoFechar={aoFechar}>
      <p className="texto-2">{texto}</p>
      <div className="pilha">
        <Botao variante={perigo ? 'perigo' : 'principal'} onClick={aoConfirmar}>{confirmar}</Botao>
        <Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao>
      </div>
    </Folha>
  )
}

/** Campo numérico com botões de menos e mais. Aceita digitar direto, com vírgula ou ponto (ex.: 12,5). */
export function Contador({ rotulo, valor, aoMudar, passo = 1, min = 0, max = 999, unidade, grande }: {
  rotulo: string; valor: number; aoMudar: (v: number) => void
  passo?: number; min?: number; max?: number; unidade?: string; grande?: boolean
}) {
  const id = useId()
  const ajustar = (v: number) => aoMudar(Math.min(max, Math.max(min, Math.round(v * 100) / 100)))
  const mostrar = (v: number) => (Number.isFinite(v) ? String(v).replace('.', ',') : '')
  // Texto digitado: fica como está enquanto o campo tem foco (para aceitar "12," no meio da digitação).
  const [texto, setTexto] = useState<string | null>(null)
  return (
    <div className={`contador${grande ? ' contador-grande' : ''}`}>
      <label htmlFor={id}>{rotulo}</label>
      <div className="contador-linha">
        <button type="button" onClick={() => ajustar(valor - passo)} aria-label={`Diminuir ${rotulo.toLowerCase()}`}><IconeMenos /></button>
        <div className="contador-valor">
          <input id={id} type="text" inputMode="decimal" autoComplete="off" value={texto ?? mostrar(valor)}
            onFocus={() => setTexto(mostrar(valor))}
            onBlur={() => { setTexto(null) }}
            onChange={(e) => {
              const t = e.target.value.replace(/[^0-9.,]/g, '')
              setTexto(t)
              const n = Number(t.replace(',', '.'))
              if (t !== '' && Number.isFinite(n)) ajustar(n)
            }} />
          {unidade && <span aria-hidden="true">{unidade}</span>}
        </div>
        <button type="button" onClick={() => ajustar(valor + passo)} aria-label={`Aumentar ${rotulo.toLowerCase()}`}><IconeMais /></button>
      </div>
    </div>
  )
}

/** Grupo de opções em cartões (uma escolha ou várias). */
export function Opcoes<T extends string | number>({ legenda, opcoes, valor, aoMudar, multiplo, colunas = 1 }: {
  legenda: string
  opcoes: { valor: T; rotulo: string; detalhe?: string }[]
  valor: T | T[] | undefined
  aoMudar: (v: T | T[]) => void
  multiplo?: boolean
  colunas?: number
}) {
  const nome = useId()
  const marcado = (v: T) => (multiplo ? (valor as T[] | undefined)?.includes(v) ?? false : valor === v)
  return (
    <fieldset className="opcoes">
      <legend>{legenda}</legend>
      <div className="opcoes-grade" style={{ gridTemplateColumns: `repeat(${colunas}, 1fr)` }}>
        {opcoes.map((o) => (
          <label key={String(o.valor)} className={`opcao${marcado(o.valor) ? ' opcao-marcada' : ''}`}>
            <input
              type={multiplo ? 'checkbox' : 'radio'}
              name={nome}
              checked={marcado(o.valor)}
              onChange={() => {
                if (!multiplo) return aoMudar(o.valor)
                const atual = (valor as T[] | undefined) ?? []
                aoMudar(atual.includes(o.valor) ? atual.filter((x) => x !== o.valor) : [...atual, o.valor])
              }}
            />
            <span className="opcao-rotulo">{o.rotulo}</span>
            {o.detalhe && <span className="opcao-detalhe">{o.detalhe}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function Alternar({ rotulo, ligado, aoMudar }: { rotulo: string; ligado: boolean; aoMudar: (v: boolean) => void }) {
  return (
    <button type="button" className="alternar" aria-pressed={ligado} onClick={() => aoMudar(!ligado)}>
      <span className="alternar-trilho" aria-hidden="true"><span className="alternar-botao" /></span>
      {rotulo}
    </button>
  )
}

/** Troca de tela depois de desenhar (nunca durante o desenho). */
export function Redirecionar({ para }: { para: string }) {
  useEffect(() => navegar(para, true), [para])
  return null
}

export function formatarTempo(segundos: number) {
  const s = Math.max(0, Math.ceil(segundos))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function formatarDuracao(segundos: number) {
  const min = Math.round(segundos / 60)
  if (min < 60) return `${min} min`
  return `${Math.floor(min / 60)} h ${min % 60} min`
}
