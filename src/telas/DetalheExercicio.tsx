// Página do exercício: animação no topo e três abas (Instruções, Resumo e Histórico).
import { useEffect, useState } from 'react'
import { AnimacaoExercicio } from '../ui/Midia'
import { MUSCULOS } from '../boneco/desenho'
import type { Exercicio } from '../boneco/tipos'
import { useDado } from '../app/useDado'
import { porId } from '../exercicios'
import { AVISO_TECNICO, EQUIPAMENTOS, ehTecnico } from '../catalogo'
import { alternarFavorito, marcarAberto } from '../dados/armazenamento'
import {
  AVISO_MAXIMO, medidasDo, NOME_MEDIDA, pontos, recordes, sessoesDoExercicio, UNIDADE, valorNaSessao,
  type Medida, type Periodo,
} from '../treino/evolucao'
import { Alternar, Botao, Pagina, Redirecionar } from '../ui/componentes'
import { IconeEstrela } from '../ui/Icones'
import { Grafico } from '../ui/Grafico'
import { Instrucoes } from '../ui/Instrucoes'

type Aba = 'instrucoes' | 'resumo' | 'historico'
const ABAS: { id: Aba; nome: string }[] = [
  { id: 'instrucoes', nome: 'Instruções' },
  { id: 'resumo', nome: 'Resumo' },
  { id: 'historico', nome: 'Histórico' },
]

const dataLonga = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
const num = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })

export function DetalheExercicio({ id }: { id: string }) {
  const ex = porId(id)
  const [destacar, setDestacar] = useState(true)
  const [aba, setAba] = useState<Aba>('instrucoes')
  const favorito = (useDado('favoritos') ?? []).includes(id)
  useEffect(() => { if (ex) marcarAberto(ex.id) }, [ex])
  if (!ex) return <Redirecionar para="biblioteca" />

  const mover = (e: React.KeyboardEvent, i: number) => {
    const n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!n) return
    const prox = ABAS[(i + n + ABAS.length) % ABAS.length]
    setAba(prox.id)
    document.getElementById(`aba-${prox.id}`)?.focus()
  }

  return (
    <Pagina titulo={ex.nome} voltar="biblioteca" rodape>
      <section className="cartao">
        {!ex.revisado && <p className="aviso-revisao">Execução em revisão por profissional</p>}
        {ehTecnico(ex.catalogo) && <p className="aviso-revisao">{AVISO_TECNICO}</p>}
        <AnimacaoExercicio key={ex.id} exercicio={ex} destacar={destacar} />
        {!ex.midia && <Alternar rotulo="Destacar músculos" ligado={destacar} aoMudar={setDestacar} />}
        <Botao variante="secundario" className="favorito" aria-pressed={favorito} onClick={() => alternarFavorito(ex.id)}>
          <IconeEstrela cheia={favorito} /> {favorito ? 'Nos favoritos' : 'Adicionar aos favoritos'}
        </Botao>
      </section>
      <div className="abas" role="tablist" aria-label="Sobre o exercício">
        {ABAS.map((a, i) => (
          <button key={a.id} id={`aba-${a.id}`} type="button" role="tab" aria-selected={aba === a.id}
            aria-controls={`painel-${a.id}`} tabIndex={aba === a.id ? 0 : -1}
            onClick={() => setAba(a.id)} onKeyDown={(e) => mover(e, i)}>
            {a.nome}
          </button>
        ))}
      </div>
      <section className="cartao" role="tabpanel" id={`painel-${aba}`} aria-labelledby={`aba-${aba}`}>
        {aba === 'instrucoes' && <Instrucoes ex={ex} />}
        {aba === 'resumo' && <Resumo ex={ex} />}
        {aba === 'historico' && <Historico ex={ex} />}
      </section>
    </Pagina>
  )
}

function Musculos({ ex }: { ex: Exercicio }) {
  return (
    <dl className="legenda">
      <div>
        <dt><span className="ponto" aria-hidden="true" />Principais</dt>
        <dd>{ex.musculosPrincipais.map((m) => MUSCULOS[m].nome).join(', ')}</dd>
      </div>
      {ex.musculosSecundarios.length > 0 && (
        <div>
          <dt><span className="ponto ponto-secundario" aria-hidden="true" />Secundários</dt>
          <dd>{ex.musculosSecundarios.map((m) => MUSCULOS[m].nome).join(', ')}</dd>
        </div>
      )}
      <div>
        <dt>Equipamento</dt>
        <dd>{ex.equipamento.length ? ex.equipamento.map((e) => EQUIPAMENTOS[e]).join(', ') : 'Nenhum'}</dd>
      </div>
    </dl>
  )
}

function Resumo({ ex }: { ex: Exercicio }) {
  const historico = useDado('historico') ?? []
  const medidas = medidasDo(ex)
  const [medida, setMedida] = useState<Medida>(medidas[0])
  const [periodo, setPeriodo] = useState<Periodo>(30)
  const sessoes = sessoesDoExercicio(historico, ex.id)
  const pts = pontos(sessoes, medida, periodo, new Date())
  const halter = ex.equipamento.includes('halteres')
  const unidade = UNIDADE[medida]

  return (
    <>
      <h2>Músculos</h2>
      <Musculos ex={ex} />
      <h2 className="espaco-topo">Sua evolução</h2>
      {sessoes.length === 0 ? (
        <p className="texto-2">Faça este exercício uma vez para ver sua evolução aqui.</p>
      ) : (
        <>
          {medidas.length > 1 && (
            <div className="filtros" role="group" aria-label="Medida">
              {medidas.map((m) => (
                <button key={m} type="button" className="chip" aria-pressed={medida === m} onClick={() => setMedida(m)}>{NOME_MEDIDA[m]}</button>
              ))}
            </div>
          )}
          {sessoes.length > 1 && (
            <div className="filtros" role="group" aria-label="Período">
              {([[30, '1 mês'], [90, '3 meses'], [365, '1 ano']] as const).map(([p, nome]) => (
                <button key={p} type="button" className="chip" aria-pressed={periodo === p} onClick={() => setPeriodo(p)}>{nome}</button>
              ))}
            </div>
          )}
          {sessoes.length === 1 ? (
            (() => {
              const v = valorNaSessao(sessoes[0], medida)
              return v === undefined
                ? <p className="texto-2">Ainda sem dado para esta medida.</p>
                : <p><span className="numero">{num(v)} {unidade}</span> <span className="texto-2">em {dataLonga(sessoes[0].data)}. Com mais um treino, o gráfico aparece aqui.</span></p>
            })()
          ) : pts.length === 0 ? (
            <p className="texto-2">Nenhum registro neste período. Escolha um período maior.</p>
          ) : pts.length === 1 ? (
            <p><span className="numero">{num(pts[0].valor)} {unidade}</span> <span className="texto-2">em {dataLonga(pts[0].data)}.</span></p>
          ) : (
            <Grafico pontos={pts} unidade={unidade} rotulo={NOME_MEDIDA[medida]} />
          )}
          {medida === 'maximo' && <p className="texto-2 pequeno">{AVISO_MAXIMO} Conta só séries de até 10 repetições.</p>}
          {halter && medidas.includes('peso') && <p className="texto-2 pequeno">Os pesos são de um halter.</p>}
          {medida === 'ajuda' && <p className="texto-2 pequeno">Na máquina assistida, menos ajuda é evolução.</p>}
          <h2 className="espaco-topo">Recordes pessoais</h2>
          <ul className="lista-resumo">
            {recordes(sessoes, medidas).map((r) => (
              <li key={r.medida}>
                <span className="item-nome">{NOME_MEDIDA[r.medida]}: {num(r.valor)} {UNIDADE[r.medida]}</span>
                <span className="texto-2">{dataLonga(r.data)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

function Historico({ ex }: { ex: Exercicio }) {
  const historico = useDado('historico') ?? []
  const sessoes = sessoesDoExercicio(historico, ex.id).reverse()
  if (!sessoes.length) return <p className="texto-2">Faça este exercício uma vez para ver seu histórico aqui.</p>
  const halter = ex.equipamento.includes('halteres')
  return (
    <ol className="historico">
      {sessoes.map((s) => (
        <li key={s.data}>
          <h3>{dataLonga(s.data)}</h3>
          <ul>
            {s.series.map((f) => (
              <li key={f.serie} className="texto-2">
                Série {f.serie}: {f.repeticoes !== undefined ? `${f.repeticoes} rep.` : `${f.segundos ?? 0} s`}
                {f.cargaKg !== undefined && f.cargaKgEsquerda !== undefined
                  ? ` com ${num(f.cargaKg)} kg (direito) e ${num(f.cargaKgEsquerda)} kg (esquerdo)`
                  : f.cargaKg ? ` com ${num(f.cargaKg)} kg${halter ? ' em cada halter' : ''}` : ''}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  )
}
