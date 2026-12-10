import {useCallback, useEffect, useMemo, useState} from 'react'
import {buscarAgendaAdmin} from './adminApi'
import {buscarServicos} from './agendaApi'
import {supabase} from './supabase'
import {hojeBahia} from './beta7Api'

const reais = valor => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(valor)||0)
const num = v => Number(String(v).replace(',','.'))
const moedaInput = v => (Number.isFinite(num(v))?num(v):0)

export default function ComandasBeta7({barbers = []}) {
  const [dia,setDia] = useState(hojeBahia)
  const [lista,setLista] = useState([])
  const [servicos,setServicos] = useState([])
  const [selecionado,setSelecionado] = useState('')
  const [itens,setItens] = useState([])
  const [ajuste,setAjuste] = useState('0')
  const [motivo,setMotivo] = useState('')
  const [salva,setSalva] = useState(false)
  const [ocupado,setOcupado] = useState(false)
  const [erro,setErro] = useState('')
  const [sucesso,setSucesso] = useState('')
  const [extra,setExtra] = useState('')
  const recarregar = useCallback(async()=>{
    setErro('')
    try {
      const [agenda, catalogo] = await Promise.all([buscarAgendaAdmin(dia,barbers.map(b=>b.id)), buscarServicos()])
      setLista(agenda)
      setServicos(catalogo)
    } catch(e) {setErro(e.message||'Não foi possível carregar os atendimentos.')}
  },[dia,barbers])
  useEffect(()=>{recarregar()},[recarregar])

  async function abrir(id){
    setSelecionado(id);setErro('');setSucesso('')
    if(!id)return
    setOcupado(true)
    try {
      const {data,error} = await supabase.rpc('beta7_admin_ler_comanda',{p_agendamento_id:id})
      if(error)throw error
      setItens((data.itens||[]).map((v,i)=>({...v,key:`${i}-${v.servico_id}`})))
      setAjuste(String(data.ajuste ?? 0));setMotivo(data.motivo || '');setSalva(!!data.salva)
    } catch(e){setErro(e.message||'Não foi possível carregar a comanda.')}
    finally {setOcupado(false)}
  }
  const total = useMemo(() => itens.reduce((n,i)=>n + moedaInput(i.preco_unitario)*Number(i.quantidade||0),0)+moedaInput(ajuste),[itens,ajuste])
  const reserva = lista.find(a=>a.id===selecionado)
  const alterar = (key, campo, valor) => {setItens(prev=>prev.map(i=>i.key===key?{...i,[campo]:valor}:i));setSalva(false);setSucesso('')}
  function adicionar(){const s=servicos.find(v=>v.id===extra);if(!s)return;
    setItens(v=>[...v,{key:`${Date.now()}-${Math.random()}`,servico_id:s.id,nome:s.nome,quantidade:1,preco_unitario:Number(s.preco)}]);setExtra('');setSalva(false)}
  const payload = () => itens.map(i=>({servico_id:i.servico_id,quantidade:Number(i.quantidade),preco_unitario:moedaInput(i.preco_unitario)}))
  async function salvar(){if(!selecionado||ocupado)return;setOcupado(true);setErro('');setSucesso('')
    try{
      const {error}=await supabase.rpc('beta7_admin_salvar_comanda',{
        p_agendamento_id:selecionado,p_itens:payload(),p_ajuste:moedaInput(ajuste),p_motivo:motivo.trim()
      });if(error)throw error
      setSalva(true);setSucesso('Comanda salva. O pagamento ainda não foi registrado.')
    }catch(e){setErro(e.message||'Falha ao salvar.')}
    finally{setOcupado(false)}
  }
  async function receber(){if(!selecionado||!salva||ocupado)return
    if(!window.confirm(`Confirmar que a barbearia RECEBEU ${reais(total)}? Essa operação entra no financeiro.`))return
    setOcupado(true);setErro('');setSucesso('')
    try{const {error}=await supabase.rpc('beta7_admin_receber_comanda',{p_agendamento_id:selecionado});if(error)throw error
      setSucesso('Recebimento registrado no financeiro, sem duplicidade.')
    }catch(e){setErro(e.message||'Não foi possível registrar o pagamento.')}
    finally{setOcupado(false)}
  }
  return <section className="card beta7-comandas">
    <div className="section-title"><span>GESTÃO DE ATENDIMENTOS</span><h2>Comanda e preço final</h2><p>Adicione serviços realizados e negocie o preço sem modificar a tabela pública.</p></div>
    <div className="beta7-comanda-filtros"><label>Data <input type="date" value={dia} onChange={e=>{setDia(e.target.value);setSelecionado('');setItens([])}} /></label>
      <label>Atendimento <select value={selecionado} onChange={e=>abrir(e.target.value)}><option value="">Selecione um cliente</option>
        {lista.map(a=><option key={a.id} value={a.id}>{new Date(a.inicio).toLocaleTimeString('pt-BR',{timeZone:'America/Bahia',hour:'2-digit',minute:'2-digit'})} · {a.barbeiros?.nome} · {a.cliente_nome}</option>)}
      </select></label></div>
    {erro&&<p className="admin-error" role="alert">{erro}</p>}
    {sucesso&&<p className="beta7-ok" role="status">{sucesso}</p>}
    {reserva&&<><p className="finance-note">{reserva.cliente_nome} · {reserva.barbeiros?.nome} · {reserva.servicos?.nome}</p>
      <div className="beta7-comanda-itens">{itens.map(i=><div className="beta7-comanda-linha" key={i.key}>
        <strong>{i.nome}</strong>
        <label>Qtd.<input aria-label={`Quantidade de ${i.nome}`} type="number" min="1" max="10" value={i.quantidade} onChange={e=>alterar(i.key,'quantidade',e.target.value)}/></label>
        <label>Valor unitário (R$)<input aria-label={`Valor de ${i.nome}`} type="number" min="0" max="10000" step="0.01" value={i.preco_unitario} onChange={e=>alterar(i.key,'preco_unitario',e.target.value)}/></label>
        <button type="button" className="admin-link" onClick={()=>{setItens(v=>v.filter(x=>x.key!==i.key));setSalva(false)}}>Remover item</button>
      </div>)}</div>
      <div className="beta7-comanda-add"><label>Acrescentar serviço<select value={extra} onChange={e=>setExtra(e.target.value)}><option value="">Selecione</option>{servicos.map(s=><option key={s.id} value={s.id}>{s.nome} · {reais(s.preco)}</option>)}</select></label>
        <button type="button" className="admin-link" disabled={!extra} onClick={adicionar}>+ Adicionar</button></div>
      <div className="beta7-comanda-filtros"><label>Ajuste de preço (R$) — negativo = desconto, positivo = acréscimo
        <input type="number" step="0.01" value={ajuste} onChange={e=>{setAjuste(e.target.value);setSalva(false)}} /></label>
        <label>Motivo do desconto ou acréscimo<input maxLength={250} placeholder="Ex.: fidelidade, cortesia, adicional" value={motivo} onChange={e=>{setMotivo(e.target.value);setSalva(false)}} /></label></div>
      <div className="beta7-comanda-total"><span>Total combinado com o cliente</span><strong>{reais(total)}</strong></div>
      <p className="finance-note">Adicionais realizados depois da reserva não ampliam automaticamente o horário agendado. Verifique a agenda antes de prolongar o atendimento.</p>
      <div className="beta7-portal-controls"><button type="button" className="primary" disabled={ocupado||itens.length===0||total<0} onClick={salvar}>{ocupado?'Processando...':'Salvar comanda'}</button>
        <button type="button" className="admin-link" disabled={ocupado||!salva} onClick={receber}>Registrar pagamento recebido</button></div>
    </>}
    {!lista.length&&<p className="empty">Não há reservas ativas nesta data.</p>}
  </section>
}
