// BETA7_V3_PERMISSOES_RAF_CARIBE_DAN_FABSON
import Financeiro from './Financeiro'
import PushNotifications from './PushNotifications'
import AgendamentoRapido from './AgendamentoRapido'
import Disponibilidade from './Disponibilidade'
import ClientesClube from './ClientesClube'
import AgendaSemanal from './AgendaSemanal'
import ComandasBeta7 from './ComandasBeta7' // BETA7_GESTAO_RAFA_20261210
import { perfilEquipe, obterEquipeBarbeiros, dbHabilitado } from './beta7Api'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { CalendarDays, Download, LogOut, RefreshCw, Trash2, UsersRound, WalletCards } from 'lucide-react'
import { buscarAgendaAdmin, cancelarAgendamentoAdmin, remarcarAgendamentoAdmin } from './adminApi'

const TIMEZONE = 'America/Bahia'
function diaHoje() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}
function horario(instant) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: TIMEZONE, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(instant))
}
function dinheiro(valor) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor)
}
function csvCampo(v) { return `"${String(v ?? '').replaceAll('"', '""')}"` }

export default function AdminPanel({ barbers, onLogout }) {
  const [aba, setAba] = useState('agenda')
  const [equipe,setEquipe]=useState(null)
  const [vinculos,setVinculos]=useState([])
  const [perfilCarregando,setPerfilCarregando]=useState(dbHabilitado)
  const [perfilErro,setPerfilErro]=useState('')
  const [dia, setDia] = useState(diaHoje)
  const [lista, setLista] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [cancelando, setCancelando] = useState('')

  useEffect(()=>{if(!dbHabilitado)return;Promise.all([perfilEquipe(),obterEquipeBarbeiros()]).then(([e,v])=>{if(!e)throw new Error('Seu login ainda nao foi vinculado a uma equipe. Configure o perfil no SQL Editor.');setEquipe(e);setVinculos(v)}).catch(e=>setPerfilErro(e.message)).finally(()=>setPerfilCarregando(false))},[])
  const barbeirosEquipe = useMemo(()=>!dbHabilitado ? barbers : barbers.filter(b=>equipe==='tecnico'||vinculos.some(v=>v.barbeiro_id===b.id && v.equipe_id===equipe)),[barbers,equipe,vinculos])
  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro('')
    if(dbHabilitado && (perfilCarregando||!equipe)) {setCarregando(false);return}
    try { setLista(await buscarAgendaAdmin(dia,barbeirosEquipe.map(b=>b.id))) }
    catch (e) { console.error(e); setErro('Não foi possível carregar a agenda. Verifique se esta conta está autorizada no Supabase.') }
    finally { setCarregando(false) }
  }, [dia,perfilCarregando,equipe,barbeirosEquipe])

  useEffect(() => { carregar() }, [carregar])

  const grupos = useMemo(() => {
    const mapa = new Map(barbeirosEquipe.map(b => [b.id, { id: b.id, nome: b.name, registros: [] }]))
    for (const a of lista) {
      if (!mapa.has(a.barbeiro_id)) mapa.set(a.barbeiro_id, { id: a.barbeiro_id, nome: a.barbeiros?.nome || 'Profissional', registros: [] })
      mapa.get(a.barbeiro_id).registros.push(a)
    }
    return [...mapa.values()]
  }, [barbeirosEquipe, lista])
  const total = lista.reduce((v, a) => v + (a.assinatura_id_beta7 ? 0 : Number(a.servicos?.preco || 0)), 0)

  async function cancelar(a) {
    if (cancelando || !window.confirm(`Cancelar ${a.servicos?.nome || 'atendimento'} de ${a.cliente_nome} às ${horario(a.inicio)}?`)) return
    setCancelando(a.id)
    try { await cancelarAgendamentoAdmin(a.id); await carregar() }
    catch (e) { console.error(e); window.alert(e.message || 'Erro ao cancelar o agendamento.') }
    finally { setCancelando('') }
  }

  async function remarcar(a){
    const nova=window.prompt('Nova data e horario (AAAA-MM-DD HH:MM). Confirme com o cliente antes:',`${dia} ${horario(a.inicio)}`);
    if(!nova)return;
    if(!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(nova)){window.alert('Formato invalido. Exemplo: 2026-12-03 14:00');return}
    const utc=new Date(nova.replace(' ','T')+':00-03:00');
    if(Number.isNaN(utc.getTime())){window.alert('Data invalida');return}
    try{await remarcarAgendamentoAdmin(a.id,utc.toISOString());await carregar();window.alert('Remarcacao concluida. Avise o cliente.')}catch(e){window.alert(e.message)}
  }
  function exportar() {
    const linhas = [
      ['Data', 'Horário', 'Barbeiro', 'Cliente', 'WhatsApp', 'Serviço', 'Duração (min)', 'Valor'],
      ...lista.map(a => [dia, horario(a.inicio), a.barbeiros?.nome, a.cliente_nome, a.cliente_whatsapp, a.servicos?.nome, a.servicos?.duracao_minutos, Number(a.servicos?.preco || 0).toFixed(2)])
    ]
    const conteudo = '\uFEFF' + linhas.map(l => l.map(csvCampo).join(';')).join('\r\n')
    const url = URL.createObjectURL(new Blob([conteudo], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = `agenda-${dia}.csv`; link.click()
    URL.revokeObjectURL(url)
  }

  return <section className="admin-wrap">
    <div className="admin-header">
      <div className="section-title"><span>PAINEL INTERNO</span><h2>Agenda da {equipe==='rafael'?'Equipe Rafael':equipe==='danilo'?'Equipe Danilo':equipe==='tecnico'?'todas as equipes (suporte técnico)':'barbearia'}</h2><p>Reservas confirmadas, por profissional.</p></div>
      <button className="admin-exit" onClick={onLogout}><LogOut size={16}/> Sair</button>
    </div>
    {/* BETA7_PUSH_NOTIFICACOES_2026 */}<PushNotifications />
    <div className="finance-tabs" role="tablist"><button role="tab" aria-selected={aba==='agenda'} className={aba==='agenda'?'active':''} onClick={()=>setAba('agenda')}>Agenda</button><button role="tab" aria-selected={aba==='semana'} className={aba==='semana'?'active':''} onClick={()=>setAba('semana')}>Semana</button><button role="tab" aria-selected={aba==='rapido'} className={aba==='rapido'?'active':''} onClick={()=>setAba('rapido')}>+ Agendamento rápido</button><button role="tab" aria-selected={aba==='financeiro'} className={aba==='financeiro'?'active':''} onClick={()=>setAba('financeiro')}>Financeiro</button><button role="tab" aria-selected={aba==='comandas'} className={aba==='comandas'?'active':''} onClick={()=>setAba('comandas')}>Comandas</button>{dbHabilitado&&<><button role="tab" aria-selected={aba==='disponibilidade'} className={aba==='disponibilidade'?'active':''} onClick={()=>setAba('disponibilidade')}>Minha disponibilidade</button>{equipe==='tecnico'&&<button role="tab" aria-selected={aba==='clientes'} className={aba==='clientes'?'active':''} onClick={()=>setAba('clientes')}>Clientes e Clube</button>}</>}</div>
    {perfilErro&&<p className="admin-error" role="alert">{perfilErro}</p>}
    {perfilCarregando&&<p className="empty">Carregando permissões da equipe...</p>}
    {!perfilCarregando&&!perfilErro&&(aba === 'comandas' ? <ComandasBeta7 barbers={barbeirosEquipe}/> : aba === 'financeiro' ? <Financeiro barbers={barbeirosEquipe} equipe={equipe}/> : aba === 'rapido' ? <AgendamentoRapido barbers={barbeirosEquipe} onSalvo={()=>{setDia(diaHoje());setAba('agenda');carregar()}}/> : aba === 'semana' ? <AgendaSemanal barbers={barbeirosEquipe}/> : aba === 'disponibilidade' ? <Disponibilidade barbers={barbeirosEquipe}/> : aba==='clientes' && equipe==='tecnico' ? <ClientesClube/> : <>
    <div className="admin-toolbar card">
      <label><CalendarDays size={17}/> Data <input aria-label="Data da agenda" type="date" value={dia} onChange={e => setDia(e.target.value)} /></label>
      <div className="admin-toolbar-actions"><button type="button" onClick={()=>setDia(diaHoje())}>Hoje</button><button type="button" onClick={()=>{const d=new Date(`${dia}T12:00:00-03:00`);d.setDate(d.getDate()+1);setDia(d.toISOString().slice(0,10))}}>Próximo dia</button>
        <button onClick={carregar} disabled={carregando}><RefreshCw size={16}/> Atualizar</button>
        <button onClick={exportar} disabled={!lista.length || carregando}><Download size={16}/> CSV</button>
      </div>
    </div>
    {erro && <p className="admin-error" role="alert">{erro}</p>}
    {carregando && <p className="empty" role="status">Consultando agenda...</p>}
    {!carregando && !erro && <>
      <div className="stats">
        <div className="stat card"><UsersRound/><span>{lista.length}</span><small>agendamentos</small></div>
        <div className="stat card"><WalletCards/><span>{dinheiro(total)}</span><small>valor previsto</small></div>
      </div>
      {grupos.length === 0 && <p className="empty">Nenhum profissional cadastrado.</p>}
      {grupos.map(g => <div className="barber-agenda card" key={g.id}>
        <div className="agenda-head"><div className="avatar small">{g.nome.slice(0,2).toUpperCase()}</div><div><strong>{g.nome}</strong><span>{g.registros.length} atendimento(s)</span></div></div>
        {!g.registros.length ? <p className="empty admin-empty">Nenhum horário marcado.</p> :
        <div className="appointments">{g.registros.map(a => <article className="appointment-row" key={a.id}>
          <time>{horario(a.inicio)}</time>
          <div className="appointment-details"><strong>{a.cliente_nome}</strong><span>{a.servicos?.nome || 'Serviço'} · {a.servicos?.duracao_minutos ?? '?'} min · {dinheiro(Number(a.servicos?.preco || 0))}</span><small>{a.cliente_whatsapp}</small><a className="appointment-whatsapp" href={`https://wa.me/${(() => { const n=String(a.cliente_whatsapp||'').replace(/\D/g,''); return n.length<=11?'55'+n:n })()}?text=${encodeURIComponent(`Olá, ${a.cliente_nome}! Seu horário na BETA 7 BARBER está marcado para ${dia} às ${horario(a.inicio)} com ${g.nome}.`)}`} target="_blank" rel="noreferrer">Enviar confirmação pelo WhatsApp</a>{dbHabilitado&&<><button className="admin-link" type="button" onClick={()=>remarcar(a)}>Remarcar</button></>}</div>
          <button title="Cancelar agendamento" aria-label={`Cancelar reserva de ${a.cliente_nome}`} disabled={!!cancelando} onClick={() => cancelar(a)}><Trash2 size={17}/></button>
        </article>)}</div>}
      </div>)}
    </>}
    </>)}
  </section>
}
