import { useDado } from '../app/useDado'
import { navegar } from '../app/rota'
import { Botao, Pagina } from '../ui/componentes'

export function Bloqueio() {
  const motivo = useDado('bloqueio')
  return (
    <Pagina titulo="Antes de começar" rodape>
      <section className="cartao">
        {motivo === 'menor' ? (
          <>
            <p>Por enquanto, o Malhaí monta treinos só para pessoas com 18 anos ou mais.</p>
            <p className="texto-2">
              Para quem tem menos de 18 anos, o ideal é treinar com acompanhamento de um profissional de educação física.
              Enquanto isso, você pode conhecer os exercícios.
            </p>
          </>
        ) : (
          <>
            <p>Antes de começar, converse com um médico. Enquanto isso, você pode conhecer os exercícios.</p>
            <p className="texto-2">
              Algumas respostas sobre a sua saúde pedem uma avaliação antes de treinar. Quando tiver a liberação,
              é só revisar as respostas.
            </p>
          </>
        )}
      </section>
      <div className="pilha">
        <Botao onClick={() => navegar('biblioteca')}>Conhecer os exercícios</Botao>
        <Botao variante="secundario" onClick={() => navegar('formulario/1')}>Revisar minhas respostas</Botao>
      </div>
    </Pagina>
  )
}
