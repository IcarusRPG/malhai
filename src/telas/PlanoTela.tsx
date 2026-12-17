// Montagem do treino: o plano gerado pelas regras e o motivo de ter ficado assim.
import { navegar } from '../app/rota'
import { useDado } from '../app/useDado'
import { remover } from '../dados/armazenamento'
import { AVISO_REPETICAO, ORIENTACAO_CARGA, ORIENTACAO_PESO_DO_CORPO } from '../treino/regras'
import { infoTipo } from '../treino/tiposTreino'
import { Botao, Pagina, Redirecionar } from '../ui/componentes'
import { ConteudoDia, tituloDia } from '../ui/ItemExercicio'

export function AvisoNovoPlano() {
  const aviso = useDado('avisoNovoPlano')
  if (!aviso) return null
  return (
    <section className="aviso" role="status">
      <p>{typeof aviso === 'string' ? aviso : 'As regras de montagem do treino foram atualizadas, então refizemos o seu plano com as mesmas respostas. Seu histórico continua salvo.'}</p>
      <button type="button" className="botao-texto-pequeno" onClick={() => remover('avisoNovoPlano')}>Entendi</button>
    </section>
  )
}

export function PlanoTela() {
  const plano = useDado('plano')
  const perfil = useDado('perfil')
  if (!plano || !perfil) return <Redirecionar para="" />
  const temCorpo = plano.dias.some((d) => d.itens.some((i) => i.pesoDoCorpo))
  const temCarga = plano.dias.some((d) => d.itens.some((i) => !i.pesoDoCorpo && i.repeticoes))
  return (
    <Pagina titulo="Seu treino está pronto" nav="semana" rodape>
      <AvisoNovoPlano />
      <section className="cartao destaque-conquista">
        <p className="conquista-titulo">Pronto, {perfil.nome.split(' ')[0]}!</p>
        {plano.tipo && <p className="texto-2">Tipo de treino: {infoTipo(plano.tipo).nome}</p>}
        <p>{plano.motivo}</p>
      </section>
      <section className="cartao">
        {plano.textoDias && <p>{plano.textoDias}</p>}
        <p>{plano.textoTempo}</p>
      </section>
      {plano.avisos.map((a) => <p key={a} className="aviso">{a}</p>)}
      <section className="cartao">
        <h2>Até onde ir em cada série</h2>
        {temCarga && <p className="texto-2">{ORIENTACAO_CARGA}</p>}
        {temCorpo && <p className="texto-2">Nos exercícios com o peso do corpo: {ORIENTACAO_PESO_DO_CORPO.toLowerCase()}</p>}
        <p className="texto-2">Se sentir dor, pare o exercício.</p>
      </section>
      {plano.avisoRepeticao && <p className="aviso">{AVISO_REPETICAO}</p>}
      {plano.dias.map((dia) => (
        <section key={dia.id} className="cartao">
          <h2>{tituloDia(dia)} <span className="texto-2 fino">· cerca de {dia.minutosEstimados} min</span></h2>
          <ConteudoDia dia={dia} />
        </section>
      ))}
      {plano.cardio && <section className="cartao"><p>{plano.cardio}</p></section>}
      <Botao grande onClick={() => navegar('semana')}>Ver minha semana</Botao>
      <Botao variante="secundario" onClick={() => navegar('escolha')}>Mudar meu treino</Botao>
    </Pagina>
  )
}
