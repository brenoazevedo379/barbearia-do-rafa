import { useEffect, useMemo, useState } from 'react'
import { buscarHorariosOcupados, criarAgendamento } from './agendaApi'
import { buscarDisponibilidade, dbHabilitado } from './beta7Api'

const horario = n => `${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`
const hoje = () => new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bahia',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())

export default function AgendamentoRapido({barbers,onSalvo}) {
 const [barbeiroId,setBarbeiroId]=useState('');const [servicos,setServicos]=useState([]);const [servicoId,setServicoId]=useState('');
 const [data,setData]=useState(hoje);const [hora,setHora]=useState('');const [ocupados,setOcupados]=useState([]);
 const [faixas,setFaixas]=useState([]);
 const [cliente,setCliente]=useState('');const [telefone,setTelefone]=useState('');const [erro,setErro]=useState('');
 const [carregando,setCarregando]=useState(false);const [salvando,setSalvando]=useState(false);
 useEffect(()=>{let ativo=true;import('./agendaApi').then(m=>m.buscarServicos()).then(s=>{if(ativo)setServicos(s.filter(x=>x.ativo!==false))}).catch(e=>{if(ativo)setErro(e.message)});return()=>{ativo=false}},[])
 useEffect(()=>{if(!barbeiroId||!data){setOcupados([]);return};let ativo=true;setCarregando(true);setHora('');Promise.all([buscarHorariosOcupados(barbeiroId,data),buscarDisponibilidade(barbeiroId,data)]).then(([r,f])=>{if(ativo){setOcupados(r);setFaixas(f);setErro('')}}).catch(e=>{if(ativo)setErro(e.message)}).finally(()=>{if(ativo)setCarregando(false)});return()=>{ativo=false}},[barbeiroId,data])
 const servico=servicos.find(s=>s.id===servicoId)
 const horarios=useMemo(()=>{if(!servico||!barbeiroId||carregando||erro)return [];const op=[];for(let n=8*60;n+servico.duracao_minutos<=20*60;n+=15){const t=new Date(`${data}T${horario(n)}:00-03:00`);const fim=new Date(t.getTime()+servico.duracao_minutos*60000);if(t<=new Date())continue;if(dbHabilitado&&!faixas.some(f=>horario(n)>=String(f.hora_inicio).slice(0,5)&&horario(n+servico.duracao_minutos)<=String(f.hora_fim).slice(0,5)))continue;if(!ocupados.some(a=>t<new Date(a.fim)&&fim>new Date(a.inicio)))op.push(horario(n))}return op},[data,servico,barbeiroId,ocupados,carregando,erro,faixas])
 async function salvar(e){e.preventDefault();if(salvando)return;setSalvando(true);setErro('');try{await criarAgendamento({barbeiroId,servicoId,clienteNome:cliente.trim(),clienteWhatsapp:telefone.replace(/\D/g,''),inicio:new Date(`${data}T${hora}:00-03:00`).toISOString()});setCliente('');setTelefone('');setHora('');setOcupados(await buscarHorariosOcupados(barbeiroId,data));onSalvo?.();window.alert('Agendamento registrado!')}catch(e){setErro(e.message||'Não foi possível agendar.');}finally{setSalvando(false)}}
 return <section className="card finance-section"><h3>Agendamento rápido</h3><p className="finance-note">Para clientes que chegaram à barbearia. A mesma verificação de horários do site público é utilizada.</p><form className="finance-form" onSubmit={salvar}>
 <label>Profissional<select required value={barbeiroId} onChange={e=>setBarbeiroId(e.target.value)}><option value="">Selecione</option>{barbers.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
 <label>Serviço<select required value={servicoId} onChange={e=>{setServicoId(e.target.value);setHora('')}}><option value="">Selecione</option>{servicos.map(s=><option key={s.id} value={s.id}>{s.nome}</option>)}</select></label>
 <label>Data<input required type="date" min={hoje()} value={data} onChange={e=>setData(e.target.value)}/></label>
 <label>Horário<select required disabled={carregando||!servico} value={hora} onChange={e=>setHora(e.target.value)}><option value="">{carregando?'Consultando...':'Selecione'}</option>{horarios.map(h=><option key={h}>{h}</option>)}</select></label>
 {!carregando && barbeiroId && servico && !erro && horarios.length === 0 && <p className="beta7-no-schedule" role="status">{faixas.length === 0 ? 'Este profissional não possui turnos liberados nesta data. Rafael e Danilo precisam abrir a agenda no painel; Fabson e Caribé atendem das 08h às 20h por padrão, salvo bloqueio.' : 'Nenhum horário livre neste dia. Escolha outra data ou outro profissional.'}</p>}
 <label>Nome do cliente<input required minLength={2} value={cliente} onChange={e=>setCliente(e.target.value)}/></label>
 <label>WhatsApp com DDD<input required inputMode="tel" value={telefone} onChange={e=>setTelefone(e.target.value)}/></label>
 {erro&&<p className="admin-error" role="alert">{erro}</p>}<button className="primary" disabled={salvando||carregando||!hora||telefone.replace(/\D/g,'').length<10||telefone.replace(/\D/g,'').length>13}>{salvando?'Salvando...':'Registrar horário'}</button>
 </form></section>
}
