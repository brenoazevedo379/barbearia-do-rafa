import { useEffect, useState } from 'react'
import { buscarDisponibilidade, salvarDisponibilidade, hojeBahia } from './beta7Api'

export default function Disponibilidade({barbers}) {
 const [barbeiro,setBarbeiro]=useState(barbers[0]?.id||'')
 const [data,setData]=useState(hojeBahia)
 const [faixas,setFaixas]=useState([])
 const [salvando,setSalvando]=useState(false)
 const [erro,setErro]=useState('')
 const [ok,setOk]=useState('')
 useEffect(()=>{if(!barbeiro)return;let live=true;setErro('');setOk('');buscarDisponibilidade(barbeiro,data).then(v=>{if(live)setFaixas(v.map(i=>({inicio:String(i.hora_inicio).slice(0,5),fim:String(i.hora_fim).slice(0,5)})))}).catch(e=>{if(live)setErro(e.message)});return()=>{live=false}},[barbeiro,data])
 async function salvar(){setSalvando(true);setErro('');setOk('');try{await salvarDisponibilidade(barbeiro,data,faixas);setOk('Disponibilidade salva. Os clientes verão apenas estes horários.')}catch(e){setErro(e.message)}finally{setSalvando(false)}}
 return <section className="card finance-section"><div className="section-title"><span>AGENDA POR ESCALA</span><h2>Minha disponibilidade</h2><p>Rafael e Danilo começam com a agenda fechada. Abra somente os dias liberados pela escala policial.</p></div>
 <div className="finance-form"><label>Profissional<select value={barbeiro} onChange={e=>setBarbeiro(e.target.value)}>{barbers.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label><label>Data<input type="date" min={hojeBahia()} value={data} onChange={e=>setData(e.target.value)}/></label></div>
 <p className="finance-note">Se apagar todas as faixas, o dia ficará fechado para Rafael e Danilo. Os demais barbeiros seguem 09h–20h por padrão, mas podem fechar este dia ou liberar turnos específicos.</p>
 {faixas.map((f,i)=><div className="beta7-time-row" key={i}><label>De<input type="time" value={f.inicio} onChange={e=>setFaixas(a=>a.map((x,j)=>j===i?{...x,inicio:e.target.value}:x))}/></label><label>Até<input type="time" value={f.fim} onChange={e=>setFaixas(a=>a.map((x,j)=>j===i?{...x,fim:e.target.value}:x))}/></label><button type="button" className="ghost" onClick={()=>setFaixas(a=>a.filter((_,j)=>j!==i))}>Remover</button></div>)}
 <div className="beta7-actions"><button type="button" className="admin-link" disabled={faixas.length>=4} onClick={()=>setFaixas(a=>[...a,{inicio:'14:00',fim:'18:00'}])}>+ Adicionar turno</button><button type="button" className="primary" disabled={salvando||!barbeiro} onClick={salvar}>{salvando?'Salvando...':'Salvar dia'}</button></div>
 {erro&&<p className="admin-error" role="alert">{erro}</p>}{ok&&<p className="beta7-ok" role="status">{ok}</p>}</section>
}
