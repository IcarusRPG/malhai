// Registrar uma atividade feita fora do plano (corrida, natação, yoga…). Não tem animação: só data, duração e distância.
import { useState } from 'react'
import { navegar } from '../app/rota'
import { useDado } from '../app/useDado'
import { ATIVIDADES, itemDoCatalogo } from '../catalogo'
import { gravar } from '../dados/armazenamento'
import { atividadesDaSemana, dataLocal, erroAtividade } from '../treino/semana'
import type { RegistroAtividade } from '../treino/tipos'
import { Botao, Pagina } from '../ui/componentes'

const LISTA = [...ATIVIDADES].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
// Aceita vírgula ou ponto. Texto que não é número vira NaN e cai na mensagem de erro.
const numero = (v: string) => (v.trim() === '' ? undefined : Number(v.trim().replace(',', '.')))

export function Atividade() {
  const hoje = dataLocal(new Date())
  const [atividadeId, setAtividade] = useState('')
  const [data, setData] = useState(hoje)
  const [minutos, setMinutos] = useState('')
  const [km, setKm] = useState('')
  const [erro, setErro] = useState('')
  const registros = useDado('atividades') ?? []
  const semana = atividadesDaSemana(registros, new Date())

  const salvar = () => {
    const novo: Partial<RegistroAtividade> = { atividadeId, data, minutos: numero(minutos), km: numero(km) }
    const e = erroAtividade(novo, new Date())
    if (e) return setErro(e)
    const limpo: RegistroAtividade = { atividadeId, data, minutos: novo.minutos!, ...(novo.km ? { km: novo.km } : {}) }
    gravar('atividades', [...registros, limpo].sort((a, b) => a.data.localeCompare(b.data)))
    navegar('semana')
  }

  const apagar = (r: RegistroAtividade) => gravar('atividades', registros.filter((x) => x !== r))

  return (
    <Pagina titulo="Registrar atividade" voltar="semana" rodape>
      <section className="cartao">
        <p className="texto-2">Fez algo fora do plano? Anote aqui. Conta no resumo da semana.</p>
        <label className="campo">
          <span className="campo-rotulo">Atividade</span>
          <select value={atividadeId} onChange={(e) => setAtividade(e.target.value)}>
            <option value="">Escolha</option>
            {LISTA.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
          </select>
        </label>
        <label className="campo">
          <span className="campo-rotulo">Data</span>
          <input type="date" value={data} max={hoje} onChange={(e) => setData(e.target.value)} />
        </label>
        <div className="linha-2">
          <label className="campo">
            <span className="campo-rotulo">Duração (min)</span>
            <input type="number" inputMode="numeric" min={1} max={600} value={minutos} onChange={(e) => setMinutos(e.target.value)} />
          </label>
          <label className="campo">
            <span className="campo-rotulo">Distância (km)</span>
            <input type="text" inputMode="decimal" value={km} onChange={(e) => setKm(e.target.value)} placeholder="Opcional" />
          </label>
        </div>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <Botao grande onClick={salvar}>Salvar atividade</Botao>
      </section>
      {semana.lista.length > 0 && (
        <section className="cartao">
          <h2>Nesta semana</h2>
          <ul className="lista-simples">
            {semana.lista.map((r, i) => (
              <li key={`${r.data}-${i}`}>
                <span>
                  {itemDoCatalogo(r.atividadeId)?.nome ?? r.atividadeId} · {r.minutos} min{r.km ? ` · ${r.km.toLocaleString('pt-BR')} km` : ''}
                  <span className="texto-2"> · {new Date(`${r.data}T12:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit' })}</span>
                </span>
                <Botao variante="texto" onClick={() => apagar(r)} aria-label={`Apagar ${itemDoCatalogo(r.atividadeId)?.nome}`}>Apagar</Botao>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Pagina>
  )
}
