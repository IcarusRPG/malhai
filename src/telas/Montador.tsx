// Montador de treino: a pessoa escolhe os dias e os exercícios. Salva sozinho a cada mudança, com "Desfazer".
// Só bloqueia o que não dá para fazer (dia de treino vazio, número fora do limite). Opinião vira sugestão da Ajuda.
import { useMemo, useState } from 'react'
import { navegar } from '../app/rota'
import { cabeMaisUm, guardarEdicao, novoIdTreino, podeEditar, salvarTreino, TEXTO_PERSONAL, treinosSalvos } from '../app/treinos'
import { useDado } from '../app/useDado'
import { AVISO_TECNICO, ehTecnico } from '../catalogo'
import { combina, termosDaBusca, textoDeBusca } from '../catalogo/busca'
import { CATALOGO_REGRAS, EXERCICIOS, type ExercicioPronto } from '../exercicios'
import { MONTADOR, NOMES_DIAS, NOMES_DIAS_CURTOS } from '../treino/config'
import { aplicar, completarDia, completarSemana, conferir, descreverSugestao, GRUPOS_GRANDES, montarDia, trocar, type Sugestao } from '../treino/ajuda'
import {
  adicionarItens, alternarDupla, atualizarItem, comoProprio, copiarDia, definirFoco, definirTipoDia, duplicarItem, errosDoPlano, modelo, moverItem,
  planoVazio, recalcular, removerItem, renomearDia, resumoDia, textoCardio, tipoDoDia, type TipoDiaMontador,
} from '../treino/montador'
import { poolDoPerfil } from '../treino/regras'
import { TIPOS } from '../treino/tiposTreino'
import type { DiaTreino, FocoForca, ItemTreino, Perfil, Plano } from '../treino/tipos'
import { Botao, Contador, Folha, Opcoes, Pagina, Redirecionar } from '../ui/componentes'
import { IconeAjuda, IconeArrastar, IconeCopiar, IconeCorrente, IconeDescer, IconeDesfazer, IconeLixo, IconeMais, IconeSubir, IconeTrocar } from '../ui/Icones'

const ORDEM_NIVEL = { iniciante: 0, intermediario: 1, avancado: 2 }
const exPorId = new Map(EXERCICIOS.map((e) => [e.id, e]))
const UNILATERAIS = new Set(EXERCICIOS.filter((e) => e.unilateral).map((e) => e.id))

/** Exercício técnico ou acima do nível da pessoa: mostra o aviso, sem bloquear. */
const precisaAviso = (e: ExercicioPronto, perfil: Perfil) => ehTecnico(e.catalogo) || ORDEM_NIVEL[e.nivel] > ORDEM_NIVEL[perfil.nivel]

// ---------- Começo: do zero, copiar ou modelo ----------

export function MontadorInicio() {
  const perfil = useDado('perfil')
  const plano = useDado('plano')
  const [modelos, setModelos] = useState(false)
  if (!perfil) return <Redirecionar para="" />
  if (plano?.origem === 'personal') {
    return <Pagina titulo="Montar treino" voltar="semana"><section className="cartao"><p>{TEXTO_PERSONAL}</p></section></Pagina>
  }
  const cabe = cabeMaisUm()
  const abrir = (p: Plano) => {
    // Sem treino ativo (primeira vez), o montado vira o ativo quando ficar pronto.
    salvarTreino(p, false)
    navegar(`montar/${p.id}`)
  }
  return (
    <Pagina titulo="Montar meu treino" voltar={plano ? 'escolha' : 'escolha'}>
      {!cabe ? (
        <section className="cartao aviso pilha">
          <p>Você já tem {MONTADOR.maxTreinosSalvos} treinos salvos. Apague um para montar outro.</p>
          <Botao variante="secundario" onClick={() => navegar('treinos')}>Ver meus treinos</Botao>
        </section>
      ) : modelos ? (
        <>
          <p className="texto-2">Escolha um modelo. Depois você muda o que quiser.</p>
          {TIPOS.map((t) => (
            <button key={t.id} type="button" className="cartao cartao-escolha" onClick={() => abrir(modelo(t.id, perfil, CATALOGO_REGRAS, novoIdTreino()))}>
              <span className="escolha-titulo">{t.nome}</span>
              <span className="texto-2">{t.diasForca}. {t.oQueE}</span>
            </button>
          ))}
          <Botao variante="texto" onClick={() => setModelos(false)}>Voltar</Botao>
        </>
      ) : (
        <>
          <h2 className="pergunta">Como quer começar?</h2>
          <button type="button" className="cartao cartao-escolha" onClick={() => abrir(planoVazio(novoIdTreino()))}>
            <span className="escolha-titulo">Do zero</span>
            <span className="texto-2">Uma semana vazia. Você escolhe os dias e os exercícios.</span>
          </button>
          {plano && (
            <button type="button" className="cartao cartao-escolha" onClick={() => abrir(comoProprio(plano, novoIdTreino(), `${plano.nomeTreino ?? 'Meu treino'} (cópia)`))}>
              <span className="escolha-titulo">Copiar meu treino atual</span>
              <span className="texto-2">Uma cópia do treino que você usa hoje, para mudar o que quiser.</span>
            </button>
          )}
          <button type="button" className="cartao cartao-escolha" onClick={() => setModelos(true)}>
            <span className="escolha-titulo">Usar um modelo</span>
            <span className="texto-2">Corpo inteiro, superior e inferior, A/B/Pernas e outros, prontos para mudar.</span>
          </button>
        </>
      )}
    </Pagina>
  )
}

// ---------- Editor ----------

export function Montador({ id }: { id: string }) {
  const perfil = useDado('perfil')
  useDado('treinos')
  const ativo = useDado('plano')
  const treino = treinosSalvos().find((t) => t.id === id)
  if (!perfil) return <Redirecionar para="" />
  if (!treino) return <Redirecionar para="treinos" />
  if (!podeEditar(treino)) {
    return <Pagina titulo="Montar treino" voltar="treinos"><section className="cartao"><p>{TEXTO_PERSONAL}</p></section></Pagina>
  }
  return <Editor key={id} treino={treino} perfil={perfil} ativoId={ativo?.id} />
}

type Folhas = { tipo: 'adicionar' } | { tipo: 'copiar' } | { tipo: 'ajuda' } | { tipo: 'trocar'; indice: number } | null

function Editor({ treino, perfil, ativoId }: { treino: Plano; perfil: Perfil; ativoId?: string }) {
  const [historico, setHistorico] = useState<Plano[]>([])
  const primeiroDia = treino.dias[0]?.diaSemana ?? 0
  const [diaSemana, setDiaSemana] = useState(primeiroDia)
  const [folha, setFolha] = useState<Folhas>(null)
  const [sugestoes, setSugestoes] = useState<{ titulo: string; lista: Sugestao[] } | null>(null)
  const [arrastando, setArrastando] = useState<number | null>(null)

  const erros = errosDoPlano(treino)
  const ehAtivo = ativoId === treino.id
  const dia = treino.dias.find((d) => d.diaSemana === diaSemana)
  const tipo = tipoDoDia(treino, diaSemana)
  const ctx = { perfil, biblioteca: EXERCICIOS }

  /** Toda mudança: guarda a versão anterior para desfazer e salva na hora. Um plano do Malhaí editado vira seu. */
  const alterar = (f: (p: Plano) => Plano) => {
    let novo = recalcular(f(treino), UNILATERAIS)
    if ((treino.origem ?? 'malhai') === 'malhai') novo = { ...comoProprio(novo, novoIdTreino(), 'Meu treino'), dias: novo.dias }
    setHistorico((h) => [...h.slice(-19), treino])
    guardarEdicao(novo, errosDoPlano(novo).length === 0, treino.id)
    if (novo.id !== treino.id) navegar(`montar/${novo.id}`, true)
  }
  const desfazer = () => {
    const anterior = historico[historico.length - 1]
    if (!anterior) return
    setHistorico((h) => h.slice(0, -1))
    guardarEdicao({ ...anterior, id: treino.id, origem: treino.origem, nomeTreino: anterior.nomeTreino }, errosDoPlano(anterior).length === 0)
  }
  const usar = () => {
    if (erros.length) return
    salvarTreino(treino, true)
    navegar('semana')
  }

  const resumoSemana = treino.dias.reduce((t, d) => {
    const r = resumoDia(d, UNILATERAIS)
    return { minutos: t.minutos + r.minutos, series: t.series + r.series }
  }, { minutos: 0, series: 0 })
  const resumo = dia ? resumoDia(dia, UNILATERAIS) : null

  return (
    <Pagina titulo="Montar treino" voltar="treinos"
      acao={historico.length > 0 && <button type="button" className="botao-texto-pequeno com-icone" onClick={desfazer}><IconeDesfazer /> Desfazer</button>}>
      <div className="montador">
        <label className="campo">
          <span className="campo-rotulo">Nome do treino</span>
          <input type="text" value={treino.nomeTreino ?? ''} maxLength={40} onChange={(e) => alterar((p) => ({ ...p, nomeTreino: e.target.value }))} />
        </label>

        <ol className="tira-montador" aria-label="Dias da semana">
          {NOMES_DIAS_CURTOS.map((nome, d) => {
            const t = tipoDoDia(treino, d)
            return (
              <li key={nome}>
                <button type="button" className={`${t}${d === diaSemana ? ' atual' : ''}`} aria-pressed={d === diaSemana}
                  aria-label={`${NOMES_DIAS[d]}: ${t}`} onClick={() => setDiaSemana(d)}>
                  <span>{nome}</span>
                  <span className="tira-montador-tipo">{t === 'treino' ? 'Treino' : t === 'cardio' ? 'Cardio' : '—'}</span>
                </button>
              </li>
            )
          })}
        </ol>

        <section className="cartao pilha">
          <h2>{NOMES_DIAS[diaSemana].replace(/^./, (c) => c.toUpperCase())}</h2>
          <Opcoes<TipoDiaMontador> legenda="Este dia é" colunas={3} valor={tipo}
            opcoes={[{ valor: 'treino', rotulo: 'Treino' }, { valor: 'cardio', rotulo: 'Cardio' }, { valor: 'descanso', rotulo: 'Descanso' }]}
            aoMudar={(v) => alterar((p) => definirTipoDia(p, diaSemana, v as TipoDiaMontador, perfil))} />
          {dia && (
            <label className="campo">
              <span className="campo-rotulo">Nome do dia</span>
              <input type="text" value={dia.nome} maxLength={30} onChange={(e) => alterar((p) => renomearDia(p, dia.id, e.target.value))} />
            </label>
          )}
          {dia?.tipo === 'forca' && (
            <label className="campo">
              <span className="campo-rotulo">Foco do dia (usado pela Ajuda do Malhaí)</span>
              <select value={dia.foco} onChange={(e) => alterar((p) => definirFoco(p, dia.id, e.target.value as FocoForca))}>
                {FOCOS.map((f) => <option key={f.valor} value={f.valor}>{f.rotulo}</option>)}
              </select>
            </label>
          )}
          {dia && dia.tipo !== 'forca' && (
            <Contador rotulo="Minutos de cardio" valor={Number(/^(\d+)/.exec(dia.atividade ?? '')?.[1] ?? 20)} passo={5} min={5} max={180}
              aoMudar={(m) => alterar((p) => ({ ...p, dias: p.dias.map((x) => (x.id === dia.id ? { ...x, atividade: textoCardio(perfil, m) } : x)) }))} />
          )}
          {dia && dia.tipo !== 'forca' && <p className="texto-2">{dia.atividade}</p>}
          {!dia && <p className="texto-2">Dia de descanso. O descanso também faz parte do treino.</p>}
        </section>

        {dia?.tipo === 'forca' && (
          <>
            {dia.itens.length === 0 && <p className="texto-2 centro">Nenhum exercício ainda. Adicione da biblioteca ou peça ajuda ao Malhaí.</p>}
            <ol className="lista-montador">
              {dia.itens.map((item, k) => (
                <li key={`${item.exercicioId}-${k}`} className={`cartao item-montador${arrastando === k ? ' arrastando' : ''}${dia.itens[k - 1]?.conjugado ? ' na-dupla' : ''}`}
                  draggable onDragStart={() => setArrastando(k)} onDragEnd={() => setArrastando(null)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => { if (arrastando !== null) alterar((p) => moverItem(p, dia.id, arrastando, k)); setArrastando(null) }}>
                  <ItemMontador dia={dia} item={item} k={k} perfil={perfil} alterar={alterar} trocar={() => setFolha({ tipo: 'trocar', indice: k })} />
                </li>
              ))}
            </ol>
            <div className="linha-botoes">
              <Botao variante="secundario" onClick={() => setFolha({ tipo: 'adicionar' })} disabled={dia.itens.length >= MONTADOR.maxExercicios}>
                <IconeMais /> Adicionar exercícios
              </Botao>
              <Botao variante="secundario" onClick={() => setFolha({ tipo: 'copiar' })}><IconeCopiar /> Copiar o dia</Botao>
            </div>
          </>
        )}
        <Botao variante="secundario" onClick={() => setFolha({ tipo: 'ajuda' })}><IconeAjuda /> Ajuda do Malhaí</Botao>

        {erros.length > 0 && (
          <section className="cartao aviso" role="status">
            <p>Para usar este treino, falta resolver:</p>
            <ul>{erros.slice(0, 4).map((e) => <li key={e}>{e}</li>)}</ul>
          </section>
        )}
        <p className="texto-2 pequeno centro">As mudanças ficam salvas sozinhas neste aparelho.</p>
      </div>

      <div className="rodape-montador">
        <p>
          {dia ? <><strong>{NOMES_DIAS_CURTOS[diaSemana]}</strong>: ~{resumo!.minutos} min{resumo!.series ? ` · ${resumo!.series} séries` : ''}<br /></> : null}
          <span className="texto-2">Semana: {treino.dias.length} {treino.dias.length === 1 ? 'dia' : 'dias'} · {resumoSemana.series} séries</span>
        </p>
        {ehAtivo
          ? <span className="selo-feito">Treino em uso</span>
          : <Botao onClick={usar} disabled={erros.length > 0}>Usar este treino</Botao>}
      </div>

      <Folha aberta={folha?.tipo === 'adicionar'} titulo="Adicionar exercícios" aoFechar={() => setFolha(null)}>
        {folha?.tipo === 'adicionar' && dia && (
          <Seletor perfil={perfil} jaNoDia={dia.itens.map((i) => i.exercicioId)} max={MONTADOR.maxExercicios - dia.itens.length}
            aoEscolher={(lista) => { alterar((p) => adicionarItens(p, dia.id, lista, perfil)); setFolha(null) }} />
        )}
      </Folha>

      <Folha aberta={folha?.tipo === 'copiar'} titulo="Copiar este dia para" aoFechar={() => setFolha(null)}>
        {dia && (
          <div className="pilha">
            {NOMES_DIAS.map((n, d) => d !== diaSemana && (
              <Botao key={n} variante="secundario" onClick={() => { alterar((p) => copiarDia(p, dia.id, d)); setFolha(null); setDiaSemana(d) }}>
                {n.replace(/^./, (c) => c.toUpperCase())}{tipoDoDia(treino, d) !== 'descanso' ? ' (substitui o que tem lá)' : ''}
              </Botao>
            ))}
          </div>
        )}
      </Folha>

      <Folha aberta={folha?.tipo === 'ajuda'} titulo="Ajuda do Malhaí" aoFechar={() => { setFolha(null); setSugestoes(null) }}>
        {folha?.tipo === 'ajuda' && (
          <Ajuda treino={treino} dia={dia} ctx={ctx} sugestoes={sugestoes} setSugestoes={setSugestoes}
            aplicar={(lista) => { alterar((p) => aplicar(p, lista)); setSugestoes(null); setFolha(null) }} />
        )}
      </Folha>

      <Folha aberta={folha?.tipo === 'trocar'} titulo="Trocar exercício" aoFechar={() => setFolha(null)}>
        {folha?.tipo === 'trocar' && dia && (() => {
          const opcoes = trocar(treino, dia.id, folha.indice, ctx)
          return opcoes.length === 0 ? <p className="texto-2">Não há outro exercício compatível com o seu equipamento.</p> : (
            <div className="pilha">
              {opcoes.map((s) => (
                <Botao key={s.acao === 'trocar' ? s.exercicioId : ''} variante="secundario" onClick={() => { alterar((p) => aplicar(p, [s])); setFolha(null) }}>
                  {s.motivo}
                </Botao>
              ))}
            </div>
          )
        })()}
      </Folha>
    </Pagina>
  )
}

const FOCOS: { valor: FocoForca; rotulo: string }[] = [
  { valor: 'livre', rotulo: 'Livre' }, { valor: 'corpo-inteiro', rotulo: 'Corpo inteiro' }, { valor: 'superior', rotulo: 'Superior' },
  { valor: 'inferior', rotulo: 'Inferior' }, { valor: 'empurrar', rotulo: 'A: empurrar' }, { valor: 'puxar', rotulo: 'B: puxar' },
  { valor: 'pernas', rotulo: 'Pernas' }, { valor: 'peito', rotulo: 'Peito' }, { valor: 'costas', rotulo: 'Costas' },
  { valor: 'ombros', rotulo: 'Ombros' }, { valor: 'bracos', rotulo: 'Braços' },
]

function ItemMontador({ dia, item, k, perfil, alterar, trocar }: {
  dia: DiaTreino; item: ItemTreino; k: number; perfil: Perfil; alterar: (f: (p: Plano) => Plano) => void; trocar: () => void
}) {
  const [aberto, setAberto] = useState(false)
  const ex = exPorId.get(item.exercicioId)
  const mudar = (m: Partial<ItemTreino>) => alterar((p) => atualizarItem(p, dia.id, k, m))
  const ultimo = k === dia.itens.length - 1
  const dupla = !!item.conjugado
  const descricao = `${item.series} × ${item.repeticoes ? `${item.repeticoes[0]}–${item.repeticoes[1]}` : `${item.segundos} s`}` +
    (dupla ? ' · bi-set, sem descanso' : ` · descanso ${item.descanso} s`)
  return (
    <>
      <div className="item-montador-topo">
        <span className="alca" aria-hidden="true" title="Arraste para mudar a ordem"><IconeArrastar /></span>
        <div className="item-montador-nome">
          <a className="link" href={`#/biblioteca/${item.exercicioId}`}>{ex?.nome ?? item.exercicioId}</a>
          <span className="texto-2 pequeno">{descricao}</span>
        </div>
        <div className="item-montador-ordem">
          <button type="button" className="botao-icone" aria-label="Subir" disabled={k === 0} onClick={() => alterar((p) => moverItem(p, dia.id, k, k - 1))}><IconeSubir /></button>
          <button type="button" className="botao-icone" aria-label="Descer" disabled={ultimo} onClick={() => alterar((p) => moverItem(p, dia.id, k, k + 1))}><IconeDescer /></button>
        </div>
      </div>
      {ex && precisaAviso(ex, perfil) && <p className="texto-2 pequeno aviso-tecnico">{AVISO_TECNICO}</p>}
      {aberto && (
        <div className="grade-2 item-montador-campos">
          <Contador rotulo="Séries" valor={item.series} min={MONTADOR.series[0]} max={MONTADOR.series[1]}
            aoMudar={(v) => alterar((p) => {
              let q = atualizarItem(p, dia.id, k, { series: v })
              // Na dupla, os dois ficam com as mesmas séries.
              if (item.conjugado) q = atualizarItem(q, dia.id, k + 1, { series: v })
              if (dia.itens[k - 1]?.conjugado) q = atualizarItem(q, dia.id, k - 1, { series: v })
              return q
            })} />
          {item.repeticoes ? (
            <>
              <Contador rotulo="Repetições (mín.)" valor={item.repeticoes[0]} min={MONTADOR.repeticoes[0]} max={item.repeticoes[1]}
                aoMudar={(v) => mudar({ repeticoes: [v, item.repeticoes![1]] })} />
              <Contador rotulo="Repetições (máx.)" valor={item.repeticoes[1]} min={item.repeticoes[0]} max={MONTADOR.repeticoes[1]}
                aoMudar={(v) => mudar({ repeticoes: [item.repeticoes![0], v] })} />
            </>
          ) : (
            <Contador rotulo="Tempo (s)" valor={item.segundos ?? 30} passo={5} min={MONTADOR.segundos[0]} max={MONTADOR.segundos[1]} aoMudar={(v) => mudar({ segundos: v })} />
          )}
          {!dupla && <Contador rotulo="Descanso (s)" valor={item.descanso} passo={15} min={MONTADOR.descanso[0]} max={MONTADOR.descanso[1]} aoMudar={(v) => mudar({ descanso: v })} />}
        </div>
      )}
      <div className="item-montador-acoes">
        <button type="button" className="botao-texto-pequeno" onClick={() => setAberto(!aberto)} aria-expanded={aberto}
          aria-label={aberto ? 'Fechar séries e descanso' : 'Ajustar séries, repetições e descanso'}>{aberto ? 'Fechar' : 'Ajustar'}</button>
        {!ultimo && (
          <button type="button" className="botao-texto-pequeno com-icone" aria-pressed={dupla}
            aria-label={dupla ? 'Desfazer o bi-set com o próximo exercício' : 'Fazer bi-set com o próximo exercício'}
            onClick={() => alterar((p) => alternarDupla(p, dia.id, k))}>
            <IconeCorrente /> Bi-set
          </button>
        )}
        <button type="button" className="botao-icone" aria-label="Trocar" onClick={trocar}><IconeTrocar /></button>
        <button type="button" className="botao-icone" aria-label="Duplicar" disabled={dia.itens.length >= MONTADOR.maxExercicios}
          onClick={() => alterar((p) => duplicarItem(p, dia.id, k))}><IconeCopiar /></button>
        <button type="button" className="botao-icone" aria-label="Remover" onClick={() => alterar((p) => removerItem(p, dia.id, k))}><IconeLixo /></button>
      </div>
    </>
  )
}

const TEXTO_BUSCA = new Map(EXERCICIOS.map((e) => [e.id, textoDeBusca(e.catalogo)]))
const GRUPOS = [...new Set(EXERCICIOS.map((e) => e.catalogo.grupoPrincipal))].sort((a, b) => a.localeCompare(b, 'pt-BR'))

/** Escolher exercícios da biblioteca: busca, filtro por grupo, vários de uma vez. Mostra só os do equipamento, ou todos. */
function Seletor({ perfil, jaNoDia, max, aoEscolher }: { perfil: Perfil; jaNoDia: string[]; max: number; aoEscolher: (l: ExercicioPronto[]) => void }) {
  const [busca, setBusca] = useState('')
  const [grupo, setGrupo] = useState('')
  const [todos, setTodos] = useState(false)
  const [marcados, setMarcados] = useState<string[]>([])
  const compativeis = useMemo(() => new Set(poolDoPerfil({ nivel: 'avancado', equipamentos: perfil.equipamentos }, EXERCICIOS).map((e) => e.id)), [perfil.equipamentos])
  const lista = useMemo(() => {
    const termos = termosDaBusca(busca)
    return EXERCICIOS.filter((e) => e.catalogo.tipo === 'exercicio' && (todos || compativeis.has(e.id)) && (!grupo || e.catalogo.grupoPrincipal === grupo) &&
      combina(TEXTO_BUSCA.get(e.id)!, termos))
      .sort((a, b) => ORDEM_NIVEL[a.nivel] - ORDEM_NIVEL[b.nivel] || a.nome.localeCompare(b.nome, 'pt-BR'))
      .slice(0, 80)
  }, [busca, grupo, todos, compativeis])
  const alternar = (id: string) => setMarcados((m) => (m.includes(id) ? m.filter((x) => x !== id) : m.length < max ? [...m, id] : m))
  return (
    <div className="pilha seletor">
      <input type="search" className="campo-busca" placeholder="Buscar exercício" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar exercício" />
      <div className="linha-2">
        <select value={grupo} onChange={(e) => setGrupo(e.target.value)} aria-label="Grupo muscular">
          <option value="">Todos os grupos</option>
          {GRUPOS.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
        <label className="opcao-som"><input type="checkbox" checked={todos} onChange={(e) => setTodos(e.target.checked)} /> Mostrar todos</label>
      </div>
      {!todos && <p className="texto-2 pequeno">Mostrando só os que combinam com o seu equipamento.</p>}
      <ul className="lista-seletor">
        {lista.map((e) => (
          <li key={e.id}>
            <label className={`opcao-seletor${marcados.includes(e.id) ? ' marcada' : ''}`}>
              <input type="checkbox" checked={marcados.includes(e.id)} onChange={() => alternar(e.id)} />
              <span>
                <span>{e.nome}</span>
                <span className="texto-2 pequeno">
                  {e.catalogo.grupoPrincipal}{jaNoDia.includes(e.id) ? ' · já está no dia' : ''}{precisaAviso(e, perfil) ? ' · técnico' : ''}
                </span>
              </span>
            </label>
          </li>
        ))}
        {lista.length === 0 && <li className="texto-2">Nenhum exercício com esses filtros.</li>}
      </ul>
      <Botao grande disabled={!marcados.length} onClick={() => aoEscolher(marcados.map((id) => exPorId.get(id)!))}>
        Adicionar{marcados.length ? ` (${marcados.length})` : ''}
      </Botao>
    </div>
  )
}

/** Ajuda do Malhaí: mostra antes de aplicar; aplica só o que a pessoa aceitar. */
function Ajuda({ treino, dia, ctx, sugestoes, setSugestoes, aplicar: aplicarLista }: {
  treino: Plano; dia?: DiaTreino; ctx: { perfil: Perfil; biblioteca: ExercicioPronto[] }
  sugestoes: { titulo: string; lista: Sugestao[] } | null; setSugestoes: (s: { titulo: string; lista: Sugestao[] } | null) => void
  aplicar: (l: Sugestao[]) => void
}) {
  const [aceitas, setAceitas] = useState<number[] | null>(null)
  const [conferencia, setConferencia] = useState<ReturnType<typeof conferir> | null>(null)
  const mostrar = (titulo: string, lista: Sugestao[]) => { setSugestoes({ titulo, lista }); setAceitas(lista.map((_, i) => i)); setConferencia(null) }
  const ehForca = dia?.tipo === 'forca'

  if (conferencia) {
    return (
      <div className="pilha">
        <h3>Séries por semana</h3>
        <table className="tabela-series">
          <tbody>
            {GRUPOS_GRANDES.map((g) => (
              <tr key={g.id}><th scope="row">{g.nome.replace(/^./, (c) => c.toUpperCase())}</th><td>{String(conferencia.series[g.id]).replace('.', ',')}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="texto-2 pequeno">Conta 1 série para o músculo principal e meia para o que ajuda. De 4 a 9 séries por semana é um bom começo; perto de 10 é uma meta comum.</p>
        {conferencia.notas.length ? <ul className="notas-ajuda">{conferencia.notas.map((n) => <li key={n}>{n}</li>)}</ul> : <p>Nada para apontar. Bom treino!</p>}
        <Botao variante="secundario" onClick={() => setConferencia(null)}>Voltar</Botao>
      </div>
    )
  }
  if (sugestoes) {
    const sel = aceitas ?? []
    return (
      <div className="pilha">
        <h3>{sugestoes.titulo}</h3>
        {sugestoes.lista.length === 0 ? <p>Nada para sugerir aqui.</p> : (
          <ul className="lista-seletor">
            {sugestoes.lista.map((s, i) => (
              <li key={i}>
                <label className={`opcao-seletor${sel.includes(i) ? ' marcada' : ''}`}>
                  <input type="checkbox" checked={sel.includes(i)} onChange={() => setAceitas(sel.includes(i) ? sel.filter((x) => x !== i) : [...sel, i])} />
                  <span><span>{descreverSugestao(s, treino, ctx.biblioteca)}</span><span className="texto-2 pequeno">{s.motivo}</span></span>
                </label>
              </li>
            ))}
          </ul>
        )}
        {sugestoes.lista.length > 0 && (
          <>
            <Botao onClick={() => aplicarLista(sugestoes.lista)}>Aplicar todas</Botao>
            <Botao variante="secundario" disabled={!sel.length} onClick={() => aplicarLista(sugestoes.lista.filter((_, i) => sel.includes(i)))}>Aplicar as marcadas</Botao>
          </>
        )}
        <Botao variante="texto" onClick={() => setSugestoes(null)}>Voltar</Botao>
        <p className="texto-2 pequeno">Depois de aplicar, o botão Desfazer volta como estava.</p>
      </div>
    )
  }
  return (
    <div className="pilha">
      <p className="texto-2">Sugestões pelas regras do Malhaí. Nada muda sem você aceitar.</p>
      {ehForca && <Botao variante="secundario" onClick={() => mostrar('Completar este dia', completarDia(treino, dia!.id, ctx))}>Completar este dia</Botao>}
      {ehForca && (
        <Botao variante="secundario" onClick={() => mostrar('Montar este dia', montarDia(treino, dia!.id, (dia!.foco === 'cardio' || dia!.foco === 'leve' ? 'livre' : dia!.foco) as FocoForca, ctx))}>
          Montar este dia
        </Botao>
      )}
      <Botao variante="secundario" onClick={() => mostrar('Completar a semana', completarSemana(treino, ctx))}>Completar a semana</Botao>
      <Botao variante="secundario" onClick={() => { setSugestoes(null); setConferencia(conferir(treino, ctx)) }}>Conferir meu treino</Botao>
      {!ehForca && <p className="texto-2 pequeno">Para completar ou montar um dia, escolha um dia de treino.</p>}
      <p className="texto-2 pequeno">Para trocar um exercício, use o botão de trocar ao lado dele.</p>
    </div>
  )
}
