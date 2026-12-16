import { useState } from 'react'
import { BonecoAnimado } from '../boneco/Boneco'
import { MUSCULOS } from '../boneco/desenho'
import { porId } from '../exercicios'
import { Alternar, Pagina, Redirecionar } from '../ui/componentes'

const NOME_EQUIP: Record<string, string> = { barra: 'Barra', banco: 'Banco', halteres: 'Halteres', esteira: 'Esteira' }

export function DetalheExercicio({ id }: { id: string }) {
  const ex = porId(id)
  const [destacar, setDestacar] = useState(true)
  if (!ex) return <Redirecionar para="biblioteca" />
  return (
    <Pagina titulo={ex.nome} voltar="biblioteca" rodape>
      <section className="cartao">
        {!ex.revisado && <p className="aviso-revisao">Execução em revisão por profissional</p>}
        <BonecoAnimado key={ex.id} exercicio={ex} destacar={destacar} />
        <Alternar rotulo="Destacar músculos" ligado={destacar} aoMudar={setDestacar} />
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
            <dd>{ex.equipamento.length ? ex.equipamento.map((e) => NOME_EQUIP[e]).join(', ') : 'Nenhum'}</dd>
          </div>
        </dl>
      </section>
      <section className="cartao">
        <h2>Como fazer</h2>
        <ol className="passos">{ex.passos.map((p) => <li key={p}>{p}</li>)}</ol>
        <h2>Erros comuns</h2>
        <ul className="erros">{ex.errosComuns.map((p) => <li key={p}>{p}</li>)}</ul>
      </section>
    </Pagina>
  )
}
