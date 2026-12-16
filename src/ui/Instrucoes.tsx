// Aba "Instruções" de um exercício: passo a passo, erros comuns, dica e outras opções.
// Também abre por cima do treino, no botão "Como fazer".
import type { Exercicio } from '../boneco/tipos'
import { porId } from '../exercicios'

/** soTexto: no treino, as outras opções aparecem só como texto, para não sair da série. */
export function Instrucoes({ ex, soTexto = false }: { ex: Exercicio; soTexto?: boolean }) {
  const opcoes = ex.alternativas.map(porId).filter((e): e is Exercicio => !!e)
  return (
    <div className="instrucoes">
      <h2 className="instrucoes-nome">{ex.nome}</h2>
      <ol className="passo-a-passo">{ex.passos.map((p) => <li key={p}>{p}</li>)}</ol>
      <section className="bloco-instrucao">
        <h3>Erros comuns</h3>
        <ul className="erros">{ex.errosComuns.map((p) => <li key={p}>{p}</li>)}</ul>
      </section>
      {ex.dica && (
        <section className="bloco-instrucao bloco-dica">
          <h3>Dica</h3>
          <p>{ex.dica}</p>
        </section>
      )}
      {opcoes.length > 0 && (
        <section className="bloco-instrucao">
          <h3>Outras opções</h3>
          <ul className="outras-opcoes">
            {opcoes.map((o) => (
              <li key={o.id}>
                {soTexto ? o.nome : <a className="link" href={`#/biblioteca/${o.id}`}>{o.nome}</a>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
