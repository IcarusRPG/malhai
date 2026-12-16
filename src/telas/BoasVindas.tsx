import { navegar } from '../app/rota'
import { Botao } from '../ui/componentes'

export function BoasVindas() {
  return (
    <div className="pagina boas-vindas">
      <main>
        <img src={`${import.meta.env.BASE_URL}img/logo.png`} alt="Malhaí, by Icarus Tecnologia" className="logo-grande" />
        <p className="frase">Seu treino, do seu jeito.</p>
        <div className="pilha">
          <Botao grande onClick={() => navegar('formulario/1')}>Montar meu treino</Botao>
          <Botao variante="texto" onClick={() => navegar('biblioteca')}>Conhecer os exercícios</Botao>
        </div>
      </main>
    </div>
  )
}
