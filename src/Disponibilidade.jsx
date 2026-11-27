import { useEffect, useMemo, useState } from 'react'
import { buscarDisponibilidade, salvarDisponibilidade, hojeBahia, diasPlantaoMes, salvarPlantoesMes } from './beta7Api'

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const YYYYMMDD = (y,m,d) => `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`
const nomePolicial = n => ['rafael','danilo'].includes(String(n||'').trim().toLocaleLowerCase('pt-BR'))

export default function Disponibilidade({barbers=[]}) {
 const [barbeiro,setBarbeiro]=useState(barbers[0]?.id||'')
 const [data,setData]=useState(hojeBahia)
 const [faixas,setFaixas]=useState([])
 const [mes,setMes]=useState(()=>hojeBahia().slice(0,7))
 const [plantoes,setPlantoes]=useState([])
 const [carregando,setCarregando]=useState(false)
 const [salvandoMes,setSalvandoMes]=useState(false)
 const [salvandoDia,setSalvandoDia]=useState(false)
 const [erro,setErro]=useState('')
 const [ok,setOk]=useState('')
 const [editarTurno,setEditarTurno]=useState(false)
 const escolhido = barbers.find(b=>String(b.id)===String(barbeiro))
 const policial = nomePolicial(escolhido?.name||escolhido?.nome)
 const today=hojeBahia()
 const monthNow=today.slice(0,7)
 const dias=useMemo(()=>{
  const [y,m]=mes.split('-').map(Number)
  const total=new Date(Date.UTC(y,m,0)).getUTCDate()
  const offset=new Date(Date.UTC(y,m-1,1)).getUTCDay()
  return {offset,items:Array.from({length:total},(_,i)=>YYYYMMDD(y,m,i+1))}
 },[mes])
 useEffect(()=>{if(!barbeiro && barbers[0]?.id)setBarbeiro(barbers[0].id)},[barbers,barbeiro])
 useEffect(()=>{if(!barbeiro)return;let live=true;setErro('');setOk('');buscarDisponibilidade(barbeiro,data).then(v=>{if(live)setFaixas(v.map(i=>({inicio:String(i.hora_inicio).slice(0,5),fim:String(i.hora_fim).slice(0,5)})))}).catch(e=>{if(live)setErro(e.message)});return()=>{live=false}},[barbeiro,data])
 useEffect(()=>{
  if(!policial||!barbeiro)return
  let live=true;setCarregando(true);setErro('');setOk('');
  diasPlantaoMes(barbeiro,mes).then(v=>{if(live)setPlantoes(v.map(x=>x.data))}).catch(e=>{if(live)setErro(e.message)}).finally(()=>{if(live)setCarregando(false)})
  return()=>{live=false}
 },[barbeiro,mes,policial])
 const alterar=(dia)=>{
  if(dia<today||carregando||salvandoMes)return
  setOk('');setErro('')
  setPlantoes(v=>v.includes(dia)?v.filter(x=>x!==dia):[...v,dia].sort())
 }
 async function salvarMes(){
  setSalvandoMes(true);setErro('');setOk('')
  try{await salvarPlantoesMes(barbeiro,mes,plantoes);setOk('Escala mensal salva! Os dias marcados ficam bloqueados; os outros ficam disponíveis das 08h às 20h.');setPlantoes((await diasPlantaoMes(barbeiro,mes)).map(x=>x.data))}
  catch(e){setErro(e.message)}finally{setSalvandoMes(false)}
 }
 async function salvarDia(){
  setSalvandoDia(true);setErro('');setOk('')
  try{await salvarDisponibilidade(barbeiro,data,faixas);setOk('Turno salvo. Horários atualizados para clientes.');if(policial&&data.slice(0,7)===mes)setPlantoes((await diasPlantaoMes(barbeiro,mes)).map(x=>x.data))}
  catch(e){setErro(e.message)}finally{setSalvandoDia(false)}
 }
 function navegar(delta){const [y,m]=mes.split('-').map(Number);const d=new Date(Date.UTC(y,m-1+delta,1));const novo=YYYYMMDD(d.getUTCFullYear(),d.getUTCMonth()+1,1).slice(0,7);if(novo>=monthNow)setMes(novo)}
 return <section className="card finance-section">
  <div className="section-title"><span>AGENDA POR ESCALA</span><h2>Minha disponibilidade</h2><p>Organize a agenda dos profissionais da BETA 7 BARBER.</p></div>
  <div className="finance-form"><label>Profissional<select value={barbeiro} onChange={e=>{setBarbeiro(e.target.value);setEditarTurno(false)}}>{barbers.map(b=><option key={b.id} value={b.id}>{b.name||b.nome}</option>)}</select></label></div>
  {policial && <div style={{marginTop:16}}>
    <h3 style={{marginBottom:6}}>Escala policial — {escolhido?.name||escolhido?.nome}</h3>
    <p className="finance-note">Marque somente os dias em que estará <strong>trabalhando na polícia</strong>. Ao <strong>salvar a escala do mês</strong>, os outros dias ficarão livres na barbearia, das <strong>08h às 20h</strong>. Você pode marcar vários dias antes de salvar.</p>
    <div className="beta7-actions" style={{alignItems:'center',justifyContent:'space-between',marginTop:12,marginBottom:12}}>
      <button type="button" className="admin-link" disabled={mes<=monthNow||salvandoMes} onClick={()=>navegar(-1)}>← Mês anterior</button>
      <strong>{new Date(`${mes}-01T12:00:00-03:00`).toLocaleDateString('pt-BR',{month:'long',year:'numeric',timeZone:'America/Bahia'})}</strong>
      <button type="button" className="admin-link" disabled={salvandoMes} onClick={()=>navegar(1)}>Próximo mês →</button>
    </div>
    {carregando?<p className="finance-note">Carregando escala...</p>:<div style={{display:'grid',gridTemplateColumns:'repeat(7,minmax(0,1fr))',gap:5,maxWidth:700}}>
      {DIAS.map(t=><div key={t} style={{fontSize:12,textAlign:'center',fontWeight:700,padding:'6px 0'}}>{t}</div>)}
      {Array.from({length:dias.offset},(_,i)=><div key={`pad-${i}`}/>)}
      {dias.items.map(d=>{const bloqueado=plantoes.includes(d),passado=d<today;return <button key={d} type="button" disabled={passado||salvandoMes} aria-pressed={bloqueado} aria-label={`${d.slice(-2)} ${bloqueado?'plantão na polícia':'livre na barbearia'}`} onClick={()=>alterar(d)} style={{borderRadius:9,padding:'12px 1px',border:`1px solid ${bloqueado?'#b95c44':'#918057'}`,background:bloqueado?'#71362f':'#1e3024',color:'#fff',cursor:passado?'default':'pointer',opacity:passado?.4:1,fontSize:14,fontWeight:700}}>{Number(d.slice(-2))}<span style={{display:'block',fontSize:9,marginTop:2,fontWeight:500}}>{bloqueado?'POLÍCIA':'LIVRE'}</span></button>})}
    </div>}
    <p className="finance-note" style={{marginTop:12}}>Verde: livre na barbearia. Vermelho: plantão na polícia (não aceita agendamentos). Dias anteriores não podem ser alterados.</p>
    <div className="beta7-actions" style={{marginTop:12}}><button type="button" className="primary" disabled={carregando||salvandoMes||!barbeiro} onClick={salvarMes}>{salvandoMes?'Salvando escala...':'Salvar escala do mês'}</button></div>
    <div style={{marginTop:18}}><button className="admin-link" type="button" onClick={()=>setEditarTurno(v=>!v)}>{editarTurno?'Ocultar ajuste de turnos':'Ajustar horário de um dia específico'}</button></div>
  </div>}
  {(!policial||editarTurno)&&<div style={{marginTop:16}}>
    <h3>{policial?'Horário especial de um dia':'Horários e bloqueios por dia'}</h3>
    <div className="finance-form"><label>Data<input type="date" min={today} value={data} onChange={e=>setData(e.target.value)}/></label></div>
    <p className="finance-note">Se remover todas as faixas e salvar, este dia ficará fechado. Para liberar um dia das 08h às 20h, adicione um turno com esses horários.</p>
    {faixas.map((f,i)=><div className="beta7-time-row" key={i}><label>De<input type="time" value={f.inicio} onChange={e=>setFaixas(a=>a.map((x,j)=>j===i?{...x,inicio:e.target.value}:x))}/></label><label>Até<input type="time" value={f.fim} onChange={e=>setFaixas(a=>a.map((x,j)=>j===i?{...x,fim:e.target.value}:x))}/></label><button type="button" className="ghost" onClick={()=>setFaixas(a=>a.filter((_,j)=>j!==i))}>Remover</button></div>)}
    <div className="beta7-actions"><button type="button" className="admin-link" disabled={faixas.length>=4} onClick={()=>setFaixas(a=>[...a,{inicio:'08:00',fim:'20:00'}])}>+ Adicionar turno</button><button type="button" className="primary" disabled={salvandoDia||!barbeiro} onClick={salvarDia}>{salvandoDia?'Salvando...':'Salvar dia'}</button></div>
  </div>}
  {erro&&<p className="admin-error" role="alert">{erro}</p>}{ok&&<p className="beta7-ok" role="status">{ok}</p>}
 </section>
}
