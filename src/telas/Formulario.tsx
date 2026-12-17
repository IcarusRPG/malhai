// Formulário em 6 passos curtos. As respostas são salvas a cada passo.
import { useState, type ReactNode } from 'react'
import { navegar } from '../app/rota'
import { gravar, ler, remover } from '../dados/armazenamento'
import { CATALOGO_REGRAS } from '../exercicios'
import { sincronizarAtivo } from '../app/treinos'
import { avaliar, idadeEm, IDADE_MINIMA, montarPlano, triar } from '../treino/regras'
import type { EquipamentoDisponivel, Local, LocalCardio, Nivel, Objetivo, Perfil, Saude } from '../treino/tipos'
import { EQUIPAMENTO_ACADEMIA, EQUIPAMENTOS, GRUPOS_EQUIPAMENTO } from '../catalogo'
import { Botao, Opcoes } from '../ui/componentes'
import { IconeVoltar } from '../ui/Icones'

type Rascunho = Partial<Perfil>
const TOTAL = 6
const TITULOS = ['Você', 'Objetivo', 'Experiência', 'Local', 'Rotina', 'Saúde']

const EQUIP_PADRAO: Record<Local, EquipamentoDisponivel[]> = {
  academia: EQUIPAMENTO_ACADEMIA,
  casa: [],
  'ar-livre': [],
}

function hojeIso() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function iniciarRascunho(): Rascunho {
  const r = { ...(ler('rascunho') ?? ler('perfil') ?? {}) } as Rascunho & { saude?: unknown }
  // A triagem é sempre respondida de novo; respostas antigas nunca voltam a ser salvas.
  delete r.saude
  delete r.triagem
  return r
}

export function Formulario({ etapa }: { etapa: number }) {
  const passo = Math.min(TOTAL, Math.max(1, etapa || 1))
  const [r, setR] = useState<Rascunho>(iniciarRascunho)
  const [erro, setErro] = useState('')
  // Respostas de saúde: só na memória desta tela. Ao concluir, vira só o resultado.
  const [saude, setSaude] = useState<Partial<Saude>>({})
  const mudar = (parcial: Rascunho) => { setR((v) => ({ ...v, ...parcial })); setErro('') }

  const validar = (): string => {
    if (passo === 1) {
      if (!r.nome?.trim()) return 'Diga como você quer ser chamado.'
      if (!r.nascimento) return 'Informe sua data de nascimento.'
      if (r.nascimento > hojeIso()) return 'A data de nascimento não pode ser no futuro.'
      if (!r.alturaCm || r.alturaCm < 100 || r.alturaCm > 250) return 'Informe a altura em centímetros, entre 100 e 250.'
      if (!r.pesoKg || r.pesoKg < 30 || r.pesoKg > 300) return 'Informe o peso em quilos, entre 30 e 300.'
    }
    if (passo === 2 && !r.objetivo) return 'Escolha um objetivo.'
    if (passo === 3 && !r.nivel) return 'Escolha sua experiência.'
    if (passo === 4 && !r.local) return 'Escolha onde você vai treinar.'
    if (passo === 5) {
      if (!r.diasPorSemana) return 'Escolha quantos dias por semana.'
      if (!r.minutosPorTreino) return 'Escolha quantos minutos por treino.'
      if (r.cardioMinutosSemana === undefined) return 'Escolha os minutos de cardio por semana.'
    }
    if (passo === 6) {
      if (PERGUNTAS_SAUDE.some((p) => saude[p.chave] === undefined)) return 'Responda todas as perguntas de saúde.'
    }
    return ''
  }

  const continuar = () => {
    const msg = validar()
    if (msg) return setErro(msg)
    gravar('rascunho', { ...r, etapa: passo + 1 } as Rascunho)
    if (passo === 1 && idadeEm(r.nascimento!, new Date()) < IDADE_MINIMA) {
      gravar('bloqueio', 'menor')
      remover('plano')
      return navegar('bloqueio')
    }
    if (passo < TOTAL) return navegar(`formulario/${passo + 1}`)
    concluir({ ...r, triagem: triar(saude as Saude, new Date()) } as Perfil)
  }

  const voltar = () => {
    gravar('rascunho', { ...r, etapa: passo } as Rascunho)
    navegar(passo === 1 ? '' : `formulario/${passo - 1}`)
  }

  return (
    <div className="pagina formulario">
      <header className="cabecalho">
        <button type="button" className="botao-voltar" onClick={voltar} aria-label="Voltar"><IconeVoltar /></button>
        <div className="progresso-texto">Passo {passo} de {TOTAL}: {TITULOS[passo - 1]}</div>
      </header>
      <div className="barra-progresso" role="progressbar" aria-valuemin={1} aria-valuemax={TOTAL} aria-valuenow={passo}
        aria-label="Progresso do formulário">
        <div style={{ width: `${(passo / TOTAL) * 100}%` }} />
      </div>
      <main>
        <form onSubmit={(e) => { e.preventDefault(); continuar() }} noValidate>
          {passo === 1 && <PassoVoce r={r} mudar={mudar} />}
          {passo === 2 && <PassoObjetivo r={r} mudar={mudar} />}
          {passo === 3 && <PassoExperiencia r={r} mudar={mudar} />}
          {passo === 4 && <PassoLocal r={r} mudar={mudar} />}
          {passo === 5 && <PassoRotina r={r} mudar={mudar} />}
          {passo === 6 && <PassoSaude respostas={saude} mudar={(p) => { setSaude((v) => ({ ...v, ...p })); setErro('') }} />}
          {erro && <p className="erro" role="alert">{erro}</p>}
          <Botao type="submit" grande className="botao-continuar">{passo === TOTAL ? 'Montar meu treino' : 'Continuar'}</Botao>
        </form>
      </main>
    </div>
  )
}

function concluir(perfil: Perfil) {
  const aval = avaliar(perfil, new Date())
  gravar('perfil', perfil)
  remover('rascunho')
  if (!aval.liberado) {
    gravar('bloqueio', aval.motivo)
    remover('plano')
    remover('sessao')
    return navegar('bloqueio')
  }
  remover('bloqueio')
  const plano = ler('plano')
  // Primeira vez: falta escolher como montar o treino (com a ajuda do Malhaí ou montando o seu).
  if (!plano) return navegar('escolha')
  // Treino montado pela pessoa ou pelo personal não muda sozinho.
  if ((plano.origem ?? 'malhai') !== 'malhai') {
    gravar('avisoNovoPlano', 'Suas respostas foram salvas. O seu treino continua como você montou.')
    return navegar('semana')
  }
  remover('sessao')
  gravar('plano', montarPlano(perfil, CATALOGO_REGRAS, new Date(), { favoritos: ler('favoritos') ?? [] }))
  sincronizarAtivo()
  navegar('plano')
}

interface PassoProps { r: Rascunho; mudar: (p: Rascunho) => void }

function Campo({ rotulo, children, dica }: { rotulo: string; children: ReactNode; dica?: string }) {
  return (
    <label className="campo">
      <span className="campo-rotulo">{rotulo}</span>
      {children}
      {dica && <span className="campo-dica">{dica}</span>}
    </label>
  )
}

function PassoVoce({ r, mudar }: PassoProps) {
  const num = (v: string) => (v === '' ? undefined : Number(v.replace(',', '.')))
  return (
    <>
      <h1>Conte um pouco sobre você</h1>
      <Campo rotulo="Como quer ser chamado">
        <input type="text" autoComplete="given-name" value={r.nome ?? ''} onChange={(e) => mudar({ nome: e.target.value })} />
      </Campo>
      <Campo rotulo="Data de nascimento">
        <input type="date" max={hojeIso()} value={r.nascimento ?? ''} onChange={(e) => mudar({ nascimento: e.target.value })} />
      </Campo>
      <div className="linha-2">
        <Campo rotulo="Altura (cm)">
          <input type="number" inputMode="numeric" min={100} max={250} value={r.alturaCm ?? ''} onChange={(e) => mudar({ alturaCm: num(e.target.value) })} />
        </Campo>
        <Campo rotulo="Peso (kg)">
          <input type="number" inputMode="decimal" min={30} max={300} step="0.1" value={r.pesoKg ?? ''} onChange={(e) => mudar({ pesoKg: num(e.target.value) })} />
        </Campo>
      </div>
      <Opcoes<string>
        legenda="Sexo biológico (opcional)"
        colunas={3}
        opcoes={[{ valor: 'feminino', rotulo: 'Feminino' }, { valor: 'masculino', rotulo: 'Masculino' }, { valor: '', rotulo: 'Prefiro não dizer' }]}
        valor={r.sexo ?? ''}
        aoMudar={(v) => mudar({ sexo: (v as string) ? (v as Perfil['sexo']) : undefined })}
      />
    </>
  )
}

function PassoObjetivo({ r, mudar }: PassoProps) {
  return (
    <>
      <h1>Qual é o seu objetivo?</h1>
      <Opcoes<Objetivo>
        legenda="Escolha o principal"
        opcoes={[
          { valor: 'perder-gordura', rotulo: 'Perder gordura' },
          { valor: 'ganhar-massa', rotulo: 'Ganhar massa' },
          { valor: 'definir', rotulo: 'Definir' },
          { valor: 'forca', rotulo: 'Ganhar força' },
          { valor: 'condicionamento', rotulo: 'Melhorar o condicionamento' },
          { valor: 'saude', rotulo: 'Cuidar da saúde' },
        ]}
        valor={r.objetivo}
        aoMudar={(v) => mudar({ objetivo: v as Objetivo })}
      />
    </>
  )
}

function PassoExperiencia({ r, mudar }: PassoProps) {
  return (
    <>
      <h1>Qual é a sua experiência com treino?</h1>
      <Opcoes<Nivel>
        legenda="Escolha a que mais combina com você"
        opcoes={[
          { valor: 'iniciante', rotulo: 'Iniciante', detalhe: 'Nunca treinei ou parei há bastante tempo.' },
          { valor: 'intermediario', rotulo: 'Intermediário', detalhe: 'Treino há alguns meses e conheço os exercícios básicos.' },
          { valor: 'avancado', rotulo: 'Avançado', detalhe: 'Treino há mais de um ano, com regularidade.' },
        ]}
        valor={r.nivel}
        aoMudar={(v) => mudar({ nivel: v as Nivel })}
      />
    </>
  )
}

function PassoLocal({ r, mudar }: PassoProps) {
  return (
    <>
      <h1>Onde você vai treinar?</h1>
      <Opcoes<Local>
        legenda="Local"
        colunas={3}
        opcoes={[{ valor: 'academia', rotulo: 'Academia' }, { valor: 'casa', rotulo: 'Casa' }, { valor: 'ar-livre', rotulo: 'Ar livre' }]}
        valor={r.local}
        aoMudar={(v) => mudar({ local: v as Local, equipamentos: EQUIP_PADRAO[v as Local] })}
      />
      {r.local && (
        <Equipamentos valor={r.equipamentos ?? []} aoMudar={(v) => mudar({ equipamentos: v })} />
      )}
      {r.local && (r.equipamentos ?? []).length === 0 && (
        <p className="texto-2">Sem equipamento, o treino usa só o peso do corpo.</p>
      )}
    </>
  )
}

function PassoRotina({ r, mudar }: PassoProps) {
  return (
    <>
      <h1>Como é a sua rotina?</h1>
      <Opcoes<number>
        legenda="Dias de treino por semana"
        colunas={5}
        opcoes={[2, 3, 4, 5, 6].map((n) => ({ valor: n, rotulo: String(n) }))}
        valor={r.diasPorSemana}
        aoMudar={(v) => mudar({ diasPorSemana: v as number })}
      />
      <Opcoes<number>
        legenda="Minutos por treino"
        colunas={5}
        opcoes={[20, 30, 45, 60, 75].map((n) => ({ valor: n, rotulo: String(n) }))}
        valor={r.minutosPorTreino}
        aoMudar={(v) => mudar({ minutosPorTreino: v as number })}
      />
      <Opcoes<number>
        legenda="Cardio: minutos por semana"
        colunas={3}
        opcoes={[0, 30, 60, 90, 120, 150].map((n) => ({ valor: n, rotulo: n === 0 ? 'Nenhum' : String(n) }))}
        valor={r.cardioMinutosSemana}
        aoMudar={(v) => mudar({ cardioMinutosSemana: v as number, cardioOnde: v === 0 ? [] : r.cardioOnde ?? [] })}
      />
      {(r.cardioMinutosSemana ?? 0) > 0 && (
        <Opcoes<LocalCardio>
          legenda="Onde vai fazer o cardio"
          multiplo
          colunas={2}
          opcoes={[
            { valor: 'esteira', rotulo: 'Esteira' },
            { valor: 'parque', rotulo: 'Parque' },
            { valor: 'bicicleta', rotulo: 'Bicicleta' },
            { valor: 'natacao', rotulo: 'Natação' },
            { valor: 'corda', rotulo: 'Corda' },
          ]}
          valor={r.cardioOnde ?? []}
          aoMudar={(v) => mudar({ cardioOnde: v as LocalCardio[] })}
        />
      )}
    </>
  )
}

const PERGUNTAS_SAUDE: { chave: keyof Saude; texto: string }[] = [
  { chave: 'dorPeito', texto: 'Você sente dor no peito ou tontura quando se exercita?' },
  { chave: 'cardiaco', texto: 'Algum médico já disse que você tem problema no coração?' },
  { chave: 'lesao', texto: 'Você teve lesão ou cirurgia nos últimos 6 meses?' },
  { chave: 'gravidez', texto: 'Você está grávida ou teve bebê nos últimos 6 meses?' },
  { chave: 'outroMotivo', texto: 'Existe outro motivo para você não fazer exercícios agora?' },
]

function PassoSaude({ respostas: s, mudar }: { respostas: Partial<Saude>; mudar: (p: Partial<Saude>) => void }) {
  return (
    <>
      <h1>Sua saúde</h1>
      <p className="texto-2">Essas respostas servem para cuidar de você. O app não guarda as respostas: guarda só se o treino foi liberado e a data.</p>
      {PERGUNTAS_SAUDE.map((p) => (
        <Opcoes<string>
          key={p.chave}
          legenda={p.texto}
          colunas={2}
          opcoes={[{ valor: 'nao', rotulo: 'Não' }, { valor: 'sim', rotulo: 'Sim' }]}
          valor={s[p.chave] === undefined ? undefined : s[p.chave] ? 'sim' : 'nao'}
          aoMudar={(v) => mudar({ [p.chave]: v === 'sim' })}
        />
      ))}
    </>
  )
}

/** Equipamentos em grupos. "Barra e anilhas" inclui a anilha avulsa. "Outros" fica recolhido. */
function Equipamentos({ valor, aoMudar }: { valor: EquipamentoDisponivel[]; aoMudar: (v: EquipamentoDisponivel[]) => void }) {
  const [mais, setMais] = useState(() => GRUPOS_EQUIPAMENTO.some((g) => g.recolhido && g.itens.some((i) => i !== 'anilha' && valor.includes(i))))
  const mudarGrupo = (novos: EquipamentoDisponivel[]) => {
    const comBarra = novos.includes('barra') && !valor.includes('barra') ? [...novos, 'anilha' as const] : novos
    aoMudar([...new Set(comBarra)])
  }
  return (
    <>
      {GRUPOS_EQUIPAMENTO.filter((g) => !g.recolhido || mais).map((g) => {
        const itens = g.itens.filter((i) => !(g.recolhido && i === 'anilha' && valor.includes('barra')))
        return (
          <Opcoes<EquipamentoDisponivel>
            key={g.id}
            legenda={g.titulo}
            multiplo
            colunas={2}
            opcoes={itens.map((i) => ({ valor: i, rotulo: EQUIPAMENTOS[i] }))}
            valor={valor}
            aoMudar={(v) => mudarGrupo(v as EquipamentoDisponivel[])}
          />
        )
      })}
      {!mais && <Botao variante="texto" onClick={() => setMais(true)}>Mostrar mais equipamentos</Botao>}
    </>
  )
}
