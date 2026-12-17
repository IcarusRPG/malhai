// "Como você quer montar o seu treino?": com a ajuda do Malhaí (tipos de treino explicados) ou montando o seu.
import { navegar } from '../app/rota'
import { salvarTreino, TEXTO_PERSONAL } from '../app/treinos'
import { useDado } from '../app/useDado'
import { gravar, ler, remover } from '../dados/armazenamento'
import { CATALOGO_REGRAS } from '../exercicios'
import { NOMES_DIAS_CURTOS } from '../treino/config'
import { montarPlano } from '../treino/regras'
import { encaixe, infoTipo, recomendar, semanaExemplo, TEXTO_MANTER, tiposEmOrdem } from '../treino/tiposTreino'
import type { Perfil, TipoTreino } from '../treino/tipos'
import { Botao, Pagina, Redirecionar } from '../ui/componentes'

/** Rótulos curtos para caber nos 7 quadradinhos em telas de 360 px. */
const CURTO: Record<string, string> = {
  'Corpo inteiro': 'Corpo', Superior: 'Sup.', Inferior: 'Inf.', Pernas: 'Pernas', Cardio: 'Cardio', Descanso: '–',
  Peito: 'Peito', Costas: 'Costas', Ombros: 'Ombro', Braços: 'Braço',
}
const LEGENDA: Record<string, string> = {
  'Corpo inteiro': 'Corpo: corpo inteiro', Superior: 'Sup.: parte de cima', Inferior: 'Inf.: pernas', A: 'A: empurrar', B: 'B: puxar', Descanso: '–: descanso',
}
const legenda = (rotulos: string[]) => [...new Set(rotulos)].map((r) => LEGENDA[r]).filter(Boolean).join(' · ')

/** Volta para quem já tem treino, ou para o começo. */
const voltarPara = () => (ler('plano') ? 'semana' : '')

export function Escolha() {
  const perfil = useDado('perfil')
  const plano = useDado('plano')
  if (!perfil) return <Redirecionar para="" />
  if (plano?.origem === 'personal') {
    return (
      <Pagina titulo="Mudar meu treino" voltar="semana">
        <section className="cartao"><p>{TEXTO_PERSONAL}</p></section>
      </Pagina>
    )
  }
  return (
    <Pagina titulo={plano ? 'Mudar meu treino' : 'Seu treino'} voltar={plano ? voltarPara() : undefined}>
      <h2 className="pergunta">Como você quer montar o seu treino?</h2>
      <button type="button" className="cartao cartao-escolha" onClick={() => navegar('tipos')}>
        <span className="escolha-titulo">Quero a ajuda do Malhaí</span>
        <span className="texto-2">Eu explico os tipos de treino e indico o que combina com você.</span>
      </button>
      <button type="button" className="cartao cartao-escolha" onClick={() => navegar('montar')}>
        <span className="escolha-titulo">Quero montar o meu</span>
        <span className="texto-2">Você escolhe os dias e os exercícios. Posso ajudar quando quiser.</span>
      </button>
      {plano && <Botao variante="texto" onClick={() => navegar('treinos')}>Ver meus treinos salvos</Botao>}
    </Pagina>
  )
}

/** Lista de tipos: o recomendado primeiro, com o motivo. */
export function Tipos() {
  const perfil = useDado('perfil')
  if (!perfil) return <Redirecionar para="" />
  const rec = recomendar(perfil)
  return (
    <Pagina titulo="Tipos de treino" voltar="escolha">
      <p className="texto-2">Toque em um tipo para ver como ele funciona. {TEXTO_MANTER}</p>
      {tiposEmOrdem(rec.tipo).map((t) => {
        const e = encaixe(t.id, perfil.nivel, perfil.diasPorSemana)
        const recomendado = t.id === rec.tipo
        return (
          <button key={t.id} type="button" className={`cartao cartao-escolha${recomendado ? ' recomendado' : ''}`} onClick={() => navegar(`tipos/${t.id}`)}>
            {recomendado && <span className="selo-recomendado">Recomendado para você</span>}
            <span className="escolha-titulo">{t.nome}{t.apelidos ? <span className="texto-2 fino"> ({t.apelidos})</span> : null}</span>
            <span className="texto-2">{recomendado ? rec.motivo : t.paraQuem}</span>
            {!e.ok && <span className="texto-2 pequeno">{e.motivo === 'nivel' ? 'O Malhaí não monta este tipo para o seu nível.' : `Pede ${t.diasForca}.`}</span>}
          </button>
        )
      })}
    </Pagina>
  )
}

/** Usa o tipo: monta o plano do Malhaí e deixa como treino ativo. */
function usarTipo(perfil: Perfil, tipo: TipoTreino, dias = perfil.diasPorSemana) {
  const novo: Perfil = { ...perfil, modo: 'malhai', tipoTreino: tipo, diasPorSemana: dias }
  gravar('perfil', novo)
  remover('sessao')
  const plano = montarPlano(novo, CATALOGO_REGRAS, new Date(), { tipo, favoritos: ler('favoritos') ?? [] })
  // O plano do Malhaí ocupa sempre a mesma vaga na lista de treinos salvos.
  if (!salvarTreino(plano, true)) gravar('plano', plano)
  navegar('plano')
}

export function DetalheTipo({ id }: { id: string }) {
  const perfil = useDado('perfil')
  if (!perfil) return <Redirecionar para="" />
  const t = tiposEmOrdem('corpo-inteiro').find((x) => x.id === id)
  if (!t) return <Redirecionar para="tipos" />
  const e = encaixe(t.id, perfil.nivel, perfil.diasPorSemana)
  const semana = semanaExemplo(t.id, perfil.nivel, perfil.diasPorSemana)
  return (
    <Pagina titulo={t.nome} voltar="tipos">
      <section className="cartao">
        {t.apelidos && <p className="texto-2">Também chamado de {t.apelidos}.</p>}
        <h2>O que é</h2>
        <p>{t.oQueE}</p>
        <h2>Uma semana de exemplo</h2>
        <ol className="semana-exemplo" aria-label="Semana de exemplo">
          {semana.map((d) => (
            <li key={d.dia} className={d.tipo}>
              <span className="texto-2 pequeno">{NOMES_DIAS_CURTOS[d.dia]}</span>
              <span className="semana-exemplo-rotulo" title={d.rotulo}>{CURTO[d.rotulo] ?? d.rotulo}</span>
            </li>
          ))}
        </ol>
        <p className="texto-2 pequeno">{legenda(semana.map((d) => d.rotulo))}</p>
        <h2>Para quem é</h2>
        <p>{t.paraQuem}</p>
        <h2>Ponto fraco</h2>
        <p>{t.pontoFraco}</p>
        <p className="texto-2">{TEXTO_MANTER}</p>
      </section>
      {e.ok ? (
        <Botao grande onClick={() => usarTipo(perfil, t.id)}>Usar este treino</Botao>
      ) : (
        <section className="cartao aviso pilha" role="status">
          <p>{e.texto}</p>
          {e.diasQueServem.map((d) => (
            <Botao key={d} variante="secundario" onClick={() => usarTipo(perfil, t.id, d)}>Mudar para {d} dias e usar</Botao>
          ))}
          {e.motivo === 'nivel' && <Botao variante="secundario" onClick={() => navegar('montar')}>Montar o meu</Botao>}
          <Botao variante="texto" onClick={() => navegar('tipos')}>Ver outro tipo</Botao>
        </section>
      )}
      <p className="texto-2 pequeno centro">Tipo recomendado para você: {infoTipo(recomendar(perfil).tipo).nome}.</p>
    </Pagina>
  )
}
