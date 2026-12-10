import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import { hojeBahia } from './beta7Api'
import AgendamentoRapido from './AgendamentoRapido'

const formatarDia = dia => new Date(`${dia}T12:00:00-03:00`).toLocaleDateString('pt-BR', {weekday:'long',day:'2-digit',month:'long'})

export default function PortalBarbeiros({ barbers = [] }) {
  const [senha, setSenha] = useState('')
  const [token, setToken] = useState('')
  const [data, setData] = useState(hojeBahia)
  const [lista, setLista] = useState([])
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [aba, setAba] = useState('agenda')

  const consultar = useCallback(async (sessao) => {
    if (!sessao) return
    setCarregando(true)
    setErro('')
    try {
      const { data: rows, error } = await supabase.rpc('beta7_portal_agenda', {p_token:sessao, p_data:data})
      if (error) throw error
      setLista(Array.isArray(rows) ? rows : [])
    } catch (e) {
      setErro(e.message || 'Não foi possível consultar a agenda.')
      if (/sess[aã]o|expirad/i.test(e.message || '')) setToken('')
    } finally { setCarregando(false) }
  }, [data])

  useEffect(() => {
    if (!token) return
    consultar(token)
    const id = setInterval(() => consultar(token), 60000)
    return () => clearInterval(id)
  }, [token, consultar])

  async function entrar(e) {
    e.preventDefault()
    if (carregando) return
    setCarregando(true)
    setErro('')
    try {
      const {data: sessao, error} = await supabase.rpc('beta7_portal_entrar', {p_senha:senha})
      if (error) throw error
      if (!sessao) throw new Error('Senha incorreta ou acesso temporariamente limitado.')
      setToken(sessao)
      setSenha('')
    } catch(e) { setErro(e.message || 'Não foi possível entrar.') }
    finally { setCarregando(false) }
  }

  if (!token) return <section className="card beta7-portal-area">
    <div className="section-title"><span>ACESSO DOS PROFISSIONAIS</span><h2>Agenda dos barbeiros</h2><p>Consulta de horários e agendamento de clientes sem reserva. Não dá acesso ao financeiro.</p></div>
    <form className="finance-form" onSubmit={entrar}>
      <label>Senha da equipe<input required type="password" autoComplete="off" value={senha} onChange={e=>setSenha(e.target.value)} placeholder="Digite a senha da equipe" /></label>
      {erro && <p className="admin-error" role="alert">{erro}</p>}
      <button className="primary" disabled={carregando || !senha}>{carregando ? 'Entrando...' : 'Ver agendas'}</button>
    </form>
  </section>

  return <section className="beta7-portal-area">
    <div className="section-title"><span>BARBEIROS</span><h2>Quadro de horários</h2><p>Somente consulta, com atualização automática a cada minuto. Clientes que chegam sem reserva podem ser cadastrados em Agendamento rápido.</p></div>
    <div className="beta7-portal-controls">
      <button className={aba === 'agenda' ? 'primary' : 'admin-link'} onClick={()=>setAba('agenda')}>Ver agendas</button>
      <button className={aba === 'rapido' ? 'primary' : 'admin-link'} onClick={()=>setAba('rapido')}>+ Agendamento rápido</button>
      <button className="admin-link" onClick={()=>{setToken('');setLista([]);setErro('')}}>Sair</button>
    </div>
    {aba === 'rapido' ? <AgendamentoRapido barbers={barbers} onSalvo={()=>{setAba('agenda');consultar(token)}}/> : <>
      <div className="card beta7-portal-controls"><label>Dia <input type="date" value={data} onChange={e=>setData(e.target.value)}/></label>
        <button className="admin-link" onClick={()=>consultar(token)} disabled={carregando}>Atualizar</button></div>
      {erro && <p className="admin-error" role="alert">{erro}</p>}
      <p className="finance-note">{formatarDia(data)} {carregando ? '· Atualizando...' : ''}</p>
      <div className="beta7-portal-grid">{lista.map(b=><article className="card beta7-portal-card" key={b.barbeiro_id}>
        <h3>{b.barbeiro}</h3>
        <p className="finance-note">{b.agendamentos?.length || 0} atendimento(s)</p>
        {(b.agendamentos || []).map((a,i)=><div className="beta7-portal-slot" key={`${i}-${a.horario}`}>
          <strong>{a.horario}</strong><div><b>{a.cliente}</b><small>{a.servico}</small></div>
        </div>)}
        {!b.agendamentos?.length && <p className="empty">Sem horários marcados nesse dia.</p>}
      </article>)}</div>
    </>}
  </section>
}
