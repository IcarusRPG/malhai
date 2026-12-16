// Revisão por um profissional de Educação Física. Sem link nos menus: abre só pelo endereço #/revisao.
// Tudo fica neste aparelho até o profissional baixar o arquivo com o resultado.
import { useState } from 'react'
import { useDado } from '../app/useDado'
import { AnimacaoExercicio } from '../ui/Midia'
import { MUSCULOS } from '../boneco/desenho'
import { gravar, remover } from '../dados/armazenamento'
import { EXERCICIOS } from '../exercicios'
import { LIMITES, VERSAO_LIMITES } from '../treino/limites'
import type { Revisao as DadosRevisao } from '../treino/tipos'
import { Botao, Pagina } from '../ui/componentes'

const VAZIA: DadosRevisao = { nome: '', cref: '', exercicios: {}, limites: {} }

function hojeIso() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Conteúdo do arquivo baixado: os pareceres e o texto exato que foi revisado. */
export function arquivoDaRevisao(r: DadosRevisao, data: string) {
  return {
    app: 'Malhaí',
    tipo: 'revisao-profissional',
    data,
    revisor: { nome: r.nome.trim(), cref: r.cref.trim() },
    versaoDasRegras: VERSAO_LIMITES,
    exercicios: EXERCICIOS.map((e) => ({
      id: e.id,
      nome: e.nome,
      parecer: r.exercicios[e.id]?.parecer ?? 'sem parecer',
      comentario: r.exercicios[e.id]?.comentario.trim() ?? '',
      passos: e.passos,
      errosComuns: e.errosComuns,
      dica: e.dica,
      musculosPrincipais: e.musculosPrincipais.map((m) => MUSCULOS[m].nome),
      musculosSecundarios: e.musculosSecundarios.map((m) => MUSCULOS[m].nome),
    })),
    limites: LIMITES.map((g) => ({ id: g.id, titulo: g.titulo, itens: g.itens, comentario: (r.limites[g.id] ?? '').trim() })),
  }
}

export function Revisao() {
  const salva = useDado('revisao') ?? VAZIA
  const [indice, setIndice] = useState(0)
  const [erro, setErro] = useState('')
  const [baixado, setBaixado] = useState(false)
  const salvar = (r: DadosRevisao) => { gravar('revisao', r); setErro(''); setBaixado(false) }
  const ex = EXERCICIOS[indice]
  const atual = salva.exercicios[ex.id] ?? { comentario: '' }
  const mudarEx = (p: Partial<typeof atual>) => salvar({ ...salva, exercicios: { ...salva.exercicios, [ex.id]: { ...atual, ...p } } })
  const comParecer = EXERCICIOS.filter((e) => salva.exercicios[e.id]?.parecer).length

  const baixar = () => {
    if (!salva.nome.trim() || !salva.cref.trim()) return setErro('Preencha seu nome e seu CREF para baixar.')
    const data = hojeIso()
    const blob = new Blob([JSON.stringify(arquivoDaRevisao(salva, data), null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `malhai-revisao-${data}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setBaixado(true)
  }

  return (
    <Pagina titulo="Revisão profissional">
      <section className="cartao">
        <p>Esta página é para o profissional de Educação Física que revisa o Malhaí.</p>
        <p className="texto-2">Suas respostas ficam só neste aparelho até você baixar o arquivo. Nada é enviado.</p>
        <label className="campo">
          <span className="campo-rotulo">Seu nome</span>
          <input value={salva.nome} autoComplete="name" onChange={(e) => salvar({ ...salva, nome: e.target.value })} />
        </label>
        <label className="campo">
          <span className="campo-rotulo">CREF</span>
          <input value={salva.cref} placeholder="000000-G/UF" onChange={(e) => salvar({ ...salva, cref: e.target.value })} />
        </label>
      </section>

      <h2>Exercícios</h2>
      <p className="texto-2 pequeno" aria-live="polite">Exercício {indice + 1} de {EXERCICIOS.length}. {comParecer} com parecer.</p>
      <section className="cartao" aria-label={ex.nome}>
        <h3 className="instrucoes-nome">{ex.nome}</h3>
        <AnimacaoExercicio key={ex.id} exercicio={ex} destacar />
        <dl className="legenda">
          <div><dt><span className="ponto" aria-hidden="true" />Principais</dt><dd>{ex.musculosPrincipais.map((m) => MUSCULOS[m].nome).join(', ')}</dd></div>
          {ex.musculosSecundarios.length > 0 && (
            <div><dt><span className="ponto ponto-secundario" aria-hidden="true" />Secundários</dt><dd>{ex.musculosSecundarios.map((m) => MUSCULOS[m].nome).join(', ')}</dd></div>
          )}
        </dl>
        <h4>Passos</h4>
        <ol className="passo-a-passo">{ex.passos.map((p) => <li key={p}>{p}</li>)}</ol>
        <h4>Erros comuns</h4>
        <ul className="erros">{ex.errosComuns.map((p) => <li key={p}>{p}</li>)}</ul>
        <h4>Dica</h4>
        <p>{ex.dica}</p>
        <div className="linha-botoes" role="group" aria-label="Parecer">
          <Botao variante="secundario" aria-pressed={atual.parecer === 'aprovado'} onClick={() => mudarEx({ parecer: 'aprovado' })}>Aprovar</Botao>
          <Botao variante="secundario" aria-pressed={atual.parecer === 'ajuste'} onClick={() => mudarEx({ parecer: 'ajuste' })}>Precisa de ajuste</Botao>
        </div>
        <label className="campo">
          <span className="campo-rotulo">Comentário sobre {ex.nome.toLowerCase()}</span>
          <textarea rows={3} value={atual.comentario} onChange={(e) => mudarEx({ comentario: e.target.value })} />
        </label>
        <div className="linha-botoes">
          <Botao variante="secundario" disabled={indice === 0} onClick={() => setIndice(indice - 1)}>Anterior</Botao>
          <Botao variante="secundario" disabled={indice === EXERCICIOS.length - 1} onClick={() => setIndice(indice + 1)}>Próximo</Botao>
        </div>
      </section>

      <h2>Limites das regras de treino</h2>
      {LIMITES.map((g) => (
        <section key={g.id} className="cartao">
          <h3>{g.titulo}</h3>
          <ul>{g.itens.map((i) => <li key={i}>{i}</li>)}</ul>
          <label className="campo">
            <span className="campo-rotulo">Comentário sobre {g.titulo.toLowerCase()}</span>
            <textarea rows={2} value={salva.limites[g.id] ?? ''}
              onChange={(e) => salvar({ ...salva, limites: { ...salva.limites, [g.id]: e.target.value } })} />
          </label>
        </section>
      ))}

      <section className="cartao">
        {erro && <p className="erro" role="alert">{erro}</p>}
        <Botao grande onClick={baixar}>Baixar o resultado</Botao>
        {baixado && <p className="texto-2" role="status">Arquivo baixado. Envie para a equipe do Malhaí.</p>}
        <Botao variante="texto" onClick={() => { remover('revisao'); setIndice(0) }}>Apagar a revisão deste aparelho</Botao>
      </section>
    </Pagina>
  )
}
