import { useState } from 'react'
import { consultarClube, hojeBahia } from './beta7Api'
export default function MembroClube({onAgendar,onVoltar}){
 const [nome,setNome]=useState(''),[whatsapp,setWhatsapp]=useState(''),[erro,setErro]=useState(''),[carregando,setCarregando]=useState(false),[dados,setDados]=useState(null)
 async function consultar(e){e.preventDefault();setErro('');setDados(null);setCarregando(true);try{const d=await consultarClube(nome,whatsapp,hojeBahia());setDados(d)}catch(e){setErro(e.message)}finally{setCarregando(false)}}
 return <section className="card main-card beta7-choice"><div className="section-title"><span>CLUBE BETA 7</span><h2>Já sou assinante</h2><p>Informe seu nome e o WhatsApp que Rafael ou Danilo cadastrou no Clube. Não precisa criar conta.</p></div>
 <form className="form" onSubmit={consultar}><label>Nome cadastrado<input required minLength={2} value={nome} onChange={e=>setNome(e.target.value)} placeholder="Seu nome"/></label><label>WhatsApp com DDD<input required inputMode="tel" value={whatsapp} onChange={e=>setWhatsapp(e.target.value)} placeholder="(71) 99999-9999"/></label><button className="primary" disabled={carregando}>{carregando?'Consultando...':'Consultar meu plano'}</button></form>
 {dados && (!dados.encontrado?<p className="finance-note">Assinatura não encontrada. Confira o nome e WhatsApp ou procure a barbearia.</p>:<div className="card finance-section"><h3>Plano {dados.plano?.toUpperCase()}</h3><p>{dados.limite===null?'Cortes ilimitados':`${dados.usados} de ${dados.limite} cortes reservados neste mês`}</p><p>{dados.elegivel?'Plano liberado para agendamento hoje.':'Consulte a barbearia ou escolha um dia permitido pelo plano.'}</p>{dados.ativo&&<button className="primary" onClick={()=>onAgendar({nome:nome.trim(),whatsapp:whatsapp.replace(/\D/g,'')})}>Escolher barbeiro e horário</button>}</div>)}
 {erro&&<p className="admin-error" role="alert">{erro}</p>}
 <p className="finance-note">Pagamentos são realizados diretamente à barbearia e liberados manualmente. Nome e telefone não são prova forte de identidade: em caso de divergência, confirme diretamente com a equipe.</p>
 <button className="ghost" onClick={onVoltar}>Voltar</button></section>
}
