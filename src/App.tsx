// Etapa 1: página de teste do boneco.
import { useState } from 'react'
import { BonecoAnimado, BonecoParado } from './boneco/Boneco'
import { MUSCULOS } from './boneco/desenho'
import { EXERCICIOS } from './exercicios'

export default function App() {
  const [id, setId] = useState(EXERCICIOS[0].id)
  const [destacar, setDestacar] = useState(true)
  const ex = EXERCICIOS.find((e) => e.id === id)!

  return (
    <div className="pagina">
      <header className="topo">
        <img src="/img/logo.png" alt="Malhaí, by Icarus Tecnologia" className="logo" />
        <p className="subtitulo">Teste do boneco</p>
      </header>

      <main>
        <nav className="lista-exercicios" aria-label="Exercícios">
          {EXERCICIOS.map((e) => (
            <button
              key={e.id}
              type="button"
              className="cartao-exercicio"
              aria-pressed={e.id === id}
              onClick={() => setId(e.id)}
            >
              <BonecoParado exercicio={e} fracao={0.6} rotulo="" className="miniatura" />
              <span>{e.nome}</span>
            </button>
          ))}
        </nav>

        <section className="cartao" aria-labelledby="nome-exercicio">
          <h1 id="nome-exercicio">{ex.nome}</h1>
          {!ex.revisado && <p className="aviso-revisao">Execução em revisão por profissional</p>}

          <BonecoAnimado key={ex.id} exercicio={ex} destacar={destacar} />

          <button
            type="button"
            className="alternar"
            aria-pressed={destacar}
            onClick={() => setDestacar((d) => !d)}
          >
            <span className="alternar-trilho" aria-hidden="true"><span className="alternar-botao" /></span>
            Destacar músculos
          </button>

          {destacar && (
            <dl className="legenda">
              <div>
                <dt><span className="ponto ponto-principal" aria-hidden="true" />Principais</dt>
                <dd>{ex.musculosPrincipais.map((m) => MUSCULOS[m].nome).join(', ')}</dd>
              </div>
              {ex.musculosSecundarios.length > 0 && (
                <div>
                  <dt><span className="ponto ponto-secundario" aria-hidden="true" />Secundários</dt>
                  <dd>{ex.musculosSecundarios.map((m) => MUSCULOS[m].nome).join(', ')}</dd>
                </div>
              )}
            </dl>
          )}
        </section>

        <section className="cartao">
          <h2>Como fazer</h2>
          <ol className="passos">{ex.passos.map((p) => <li key={p}>{p}</li>)}</ol>
          <h2>Erros comuns</h2>
          <ul className="erros">{ex.errosComuns.map((p) => <li key={p}>{p}</li>)}</ul>
        </section>
      </main>

      <footer className="rodape">O Malhaí não substitui a orientação de um profissional.</footer>
    </div>
  )
}
