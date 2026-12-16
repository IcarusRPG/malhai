// Biblioteca: busca (com nomes alternativos) e filtros por músculo, equipamento, nível e tipo.
// Favoritos e exercícios usados por último aparecem primeiro. A lista desenha aos poucos, para rolar leve com 400+ itens.
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { MUSCULOS } from '../boneco/desenho'
import { useDado } from '../app/useDado'
import { EQUIPAMENTOS, type IdEquipamento } from '../catalogo'
import { combina, termosDaBusca, textoDeBusca } from '../catalogo/busca'
import { EXERCICIOS } from '../exercicios'
import { Pagina } from '../ui/componentes'
import { IconeBusca } from '../ui/Icones'
import { Miniatura } from '../ui/Midia'

const TIPOS = [
  { valor: '', rotulo: 'Todos' },
  { valor: 'musculacao', rotulo: 'Musculação' },
  { valor: 'calistenia', rotulo: 'Peso do corpo' },
  { valor: 'cardio', rotulo: 'Cardio' },
]
const NIVEIS = [
  { valor: '', rotulo: 'Todos' },
  { valor: 'iniciante', rotulo: 'Iniciante' },
  { valor: 'intermediario', rotulo: 'Intermediário' },
  { valor: 'avancado', rotulo: 'Avançado' },
]
const POR_VEZ = 40

// Texto de busca de cada exercício, calculado uma vez.
const INDICE = EXERCICIOS.map((e) => ({
  ex: e,
  texto: textoDeBusca(e.catalogo, [...e.musculosPrincipais, ...e.musculosSecundarios].map((m) => MUSCULOS[m].nome)),
}))
const GRUPOS = [...new Set(EXERCICIOS.map((e) => e.catalogo.grupoPrincipal))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
const EQUIPS = [...new Set(EXERCICIOS.flatMap((e) => e.equipamento))].sort((a, b) => EQUIPAMENTOS[a].localeCompare(EQUIPAMENTOS[b], 'pt-BR'))

export function Biblioteca() {
  const [busca, setBusca] = useState('')
  const [tipo, setTipo] = useState('')
  const [grupo, setGrupo] = useState('')
  const [equip, setEquip] = useState('')
  const [nivel, setNivel] = useState('')
  const buscaAdiada = useDeferredValue(busca)
  const temPlano = !!useDado('plano')
  const bloqueado = !!useDado('bloqueio')
  const favDado = useDado('favoritos')
  const abertosDado = useDado('abertos')
  const histDado = useDado('historico')
  const favoritos = useMemo(() => favDado ?? [], [favDado])
  const abertos = useMemo(() => abertosDado ?? [], [abertosDado])
  const historico = useMemo(() => histDado ?? [], [histDado])
  const fim = useRef<HTMLDivElement>(null)

  const lista = useMemo(() => {
    const termos = termosDaBusca(buscaAdiada)
    // Usado por último: aberto na biblioteca ou feito no treino, o mais recente primeiro.
    const recentes = [...abertos, ...historico.slice().reverse().flatMap((r) => r.feitas.map((f) => f.exercicioId))]
    const ordem = (id: string) => {
      if (favoritos.includes(id)) return 0
      const r = recentes.indexOf(id)
      return r >= 0 ? 1 + r / 10000 : 2
    }
    return INDICE.filter(({ ex, texto }) =>
      combina(texto, termos) &&
      (!tipo || ex.modalidade === tipo) &&
      (!grupo || ex.catalogo.grupoPrincipal === grupo) &&
      (!nivel || ex.nivel === nivel) &&
      (!equip || (equip === 'nenhum' ? ex.equipamento.length === 0 : ex.equipamento.includes(equip as IdEquipamento))))
      .map(({ ex }) => ex)
      .sort((a, b) => ordem(a.id) - ordem(b.id) || a.nome.localeCompare(b.nome, 'pt-BR'))
  }, [buscaAdiada, tipo, grupo, nivel, equip, favoritos, abertos, historico])

  // Quantos itens desenhar. Filtro novo volta a mostrar só o começo da lista.
  const chave = [buscaAdiada, tipo, grupo, nivel, equip].join('|')
  const [pagina, setPagina] = useState({ chave, n: POR_VEZ })
  const mostrar = pagina.chave === chave ? pagina.n : POR_VEZ

  // Perto do fim da lista, desenha mais itens.
  useEffect(() => {
    const alvo = fim.current
    if (!alvo || mostrar >= lista.length || typeof IntersectionObserver === 'undefined') return
    const obs = new IntersectionObserver((e) => { if (e[0].isIntersecting) setPagina({ chave, n: mostrar + POR_VEZ }) }, { rootMargin: '600px' })
    obs.observe(alvo)
    return () => obs.disconnect()
  }, [mostrar, lista.length, chave])

  return (
    <Pagina titulo="Exercícios" nav={temPlano ? 'biblioteca' : undefined} voltar={temPlano ? undefined : bloqueado ? 'bloqueio' : ''} rodape>
      <label className="busca">
        <IconeBusca />
        <span className="visualmente-oculto">Buscar exercício</span>
        <input type="search" placeholder="Nome, músculo ou equipamento" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </label>
      <div className="filtros" role="group" aria-label="Tipo">
        {TIPOS.map((m) => (
          <button key={m.valor} type="button" className="chip" aria-pressed={tipo === m.valor} onClick={() => setTipo(m.valor)}>
            {m.rotulo}
          </button>
        ))}
      </div>
      <div className="linha-2">
        <label className="campo">
          <span className="campo-rotulo">Músculo</span>
          <select value={grupo} onChange={(e) => setGrupo(e.target.value)}>
            <option value="">Todos</option>
            {GRUPOS.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </label>
        <label className="campo">
          <span className="campo-rotulo">Equipamento</span>
          <select value={equip} onChange={(e) => setEquip(e.target.value)}>
            <option value="">Todos</option>
            <option value="nenhum">Sem equipamento</option>
            {EQUIPS.map((e) => <option key={e} value={e}>{EQUIPAMENTOS[e]}</option>)}
          </select>
        </label>
      </div>
      <label className="campo">
        <span className="campo-rotulo">Nível</span>
        <select value={nivel} onChange={(e) => setNivel(e.target.value)}>
          {NIVEIS.map((n) => <option key={n.valor} value={n.valor}>{n.rotulo}</option>)}
        </select>
      </label>
      <p className="texto-2 pequeno" aria-live="polite">{lista.length} {lista.length === 1 ? 'exercício' : 'exercícios'}</p>
      {lista.length === 0 ? (
        <p className="cartao texto-2">Nenhum exercício com esses filtros.</p>
      ) : (
        <ul className="grade-exercicios">
          {lista.slice(0, mostrar).map((e) => (
            <li key={e.id}>
              <a href={`#/biblioteca/${e.id}`} className="cartao-biblioteca">
                <Miniatura exercicio={e} />
                <span className="item-nome">
                  {favoritos.includes(e.id) && <span className="estrela" aria-label="Favorito">★ </span>}
                  {e.nome}
                </span>
                <span className="item-detalhe">{e.catalogo.grupoPrincipal}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      <div ref={fim} />
    </Pagina>
  )
}
