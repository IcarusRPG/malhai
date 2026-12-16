// Biblioteca: busca e filtros por modalidade, músculo e equipamento.
import { useMemo, useState } from 'react'
import { BonecoParado } from '../boneco/Boneco'
import { MUSCULOS } from '../boneco/desenho'
import type { Musculo } from '../boneco/tipos'
import { useDado } from '../app/useDado'
import { EXERCICIOS } from '../exercicios'
import { Pagina } from '../ui/componentes'
import { IconeBusca } from '../ui/Icones'

const MODALIDADES = [
  { valor: '', rotulo: 'Todas' },
  { valor: 'musculacao', rotulo: 'Musculação' },
  { valor: 'calistenia', rotulo: 'Peso do corpo' },
  { valor: 'cardio', rotulo: 'Cardio' },
]
const EQUIPAMENTOS = [
  { valor: '', rotulo: 'Todos' },
  { valor: 'nenhum', rotulo: 'Sem equipamento' },
  { valor: 'barra', rotulo: 'Barra' },
  { valor: 'banco', rotulo: 'Banco' },
  { valor: 'halteres', rotulo: 'Halteres' },
  { valor: 'esteira', rotulo: 'Esteira' },
]

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function Biblioteca() {
  const [busca, setBusca] = useState('')
  const [modalidade, setModalidade] = useState('')
  const [musculo, setMusculo] = useState('')
  const [equip, setEquip] = useState('')
  const temPlano = !!useDado('plano')
  const bloqueado = !!useDado('bloqueio')

  const lista = useMemo(() => EXERCICIOS.filter((e) => {
    const texto = semAcento(`${e.nome} ${[...e.musculosPrincipais, ...e.musculosSecundarios].map((m) => MUSCULOS[m].nome).join(' ')}`)
    if (busca && !texto.includes(semAcento(busca.trim()))) return false
    if (modalidade && e.modalidade !== modalidade) return false
    if (musculo && !e.musculosPrincipais.includes(musculo as Musculo) && !e.musculosSecundarios.includes(musculo as Musculo)) return false
    if (equip === 'nenhum' && e.equipamento.length) return false
    if (equip && equip !== 'nenhum' && !e.equipamento.includes(equip as 'barra')) return false
    return true
  }), [busca, modalidade, musculo, equip])

  const musculosUsados = (Object.keys(MUSCULOS) as Musculo[]).filter((m) =>
    EXERCICIOS.some((e) => e.musculosPrincipais.includes(m) || e.musculosSecundarios.includes(m)))

  return (
    <Pagina titulo="Exercícios" nav={temPlano ? 'biblioteca' : undefined} voltar={temPlano ? undefined : bloqueado ? 'bloqueio' : ''} rodape>
      <label className="busca">
        <IconeBusca />
        <span className="visualmente-oculto">Buscar exercício</span>
        <input type="search" placeholder="Buscar por nome ou músculo" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </label>
      <div className="filtros" role="group" aria-label="Modalidade">
        {MODALIDADES.map((m) => (
          <button key={m.valor} type="button" className="chip" aria-pressed={modalidade === m.valor} onClick={() => setModalidade(m.valor)}>
            {m.rotulo}
          </button>
        ))}
      </div>
      <div className="linha-2">
        <label className="campo">
          <span className="campo-rotulo">Músculo</span>
          <select value={musculo} onChange={(e) => setMusculo(e.target.value)}>
            <option value="">Todos</option>
            {musculosUsados.map((m) => <option key={m} value={m}>{MUSCULOS[m].nome}</option>)}
          </select>
        </label>
        <label className="campo">
          <span className="campo-rotulo">Equipamento</span>
          <select value={equip} onChange={(e) => setEquip(e.target.value)}>
            {EQUIPAMENTOS.map((m) => <option key={m.valor} value={m.valor}>{m.rotulo}</option>)}
          </select>
        </label>
      </div>
      <p className="texto-2 pequeno" aria-live="polite">{lista.length} {lista.length === 1 ? 'exercício' : 'exercícios'}</p>
      {lista.length === 0 ? (
        <p className="cartao texto-2">Nenhum exercício com esses filtros.</p>
      ) : (
        <ul className="grade-exercicios">
          {lista.map((e) => (
            <li key={e.id}>
              <a href={`#/biblioteca/${e.id}`} className="cartao-biblioteca">
                <BonecoParado exercicio={e} fracao={0.6} rotulo="" className="miniatura" />
                <span className="item-nome">{e.nome}</span>
                <span className="item-detalhe">{e.musculosPrincipais.map((m) => MUSCULOS[m].nome).join(', ')}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      <p className="texto-2 pequeno centro">A biblioteca ainda tem 10 exercícios e vai crescer.</p>
    </Pagina>
  )
}
