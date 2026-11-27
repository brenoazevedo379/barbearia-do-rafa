import { useCallback, useEffect, useMemo, useState } from 'react'
import { BarChart3, Plus, RefreshCw, Trash2, CheckCircle2, Undo2 } from 'lucide-react'
import { buscarFinanceiro, concluirAtendimento, removerRecebimento, adicionarDespesa, excluirDespesa, receitaClubeMensal } from './financeiroApi'
import {dbHabilitado} from './beta7Api'

const moeda = n => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(n)||0)
const mesAtual=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bahia',year:'numeric',month:'2-digit'}).format(new Date()).slice(0,7)
const hora = v => new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).format(new Date(v))
export default function Financeiro({barbers}) {
  const [mes,setMes]=useState(mesAtual)
  const [dados,setDados]=useState({agenda:[],recebimentos:[],despesas:[]})
  const [loading,setLoading]=useState(true)
  const [receitaClube,setReceitaClube]=useState(0)
  const [erro,setErro]=useState('')
  const [ocupado,setOcupado]=useState(false)
  const [descricao,setDescricao]=useState('')
  const [tipo,setTipo]=useState('fixa')
  const [categoria,setCategoria]=useState('Outros')
  const [valor,setValor]=useState('')
  const [recorrente,setRecorrente]=useState(false)
  const [dia,setDia]=useState('10')
  const carregar=useCallback(async()=>{
    setLoading(true);setErro('')
    try {const [d,clube]=await Promise.all([buscarFinanceiro(mes,barbers.map(b=>b.id)),receitaClubeMensal(mes)]);setDados(d);setReceitaClube(clube)}
    catch(e){console.error(e);setErro(`Não foi possível carregar o financeiro: ${e.message}. Verifique se o SQL desta atualização foi executado e se o site recebeu a publicação.`)}
    finally{setLoading(false)}
  },[mes,barbers])
  useEffect(()=>{carregar()},[carregar])
  const recebidos = useMemo(()=>new Map(dados.recebimentos.map(r=>[r.agendamento_id,r])),[dados.recebimentos])
  const resumo = useMemo(()=>{
    const barbeiros = barbers.map(b=>({id:b.id,nome:b.name,previstos:0,concluidos:0,receitaPrevista:0,receitaRecebida:0}))
    const byId = new Map(barbeiros.map(b=>[b.id,b]))
    for (const a of dados.agenda){
      let b=byId.get(a.barbeiro_id)
      if(!b){b={id:a.barbeiro_id,nome:a.barbeiros?.nome||'Profissional',previstos:0,concluidos:0,receitaPrevista:0,receitaRecebida:0};barbeiros.push(b);byId.set(b.id,b)}
      b.previstos++;b.receitaPrevista+=a.assinatura_id_beta7?0:Number(a.servicos?.preco||0)
      if(recebidos.has(a.id)){b.concluidos++;b.receitaRecebida+=Number(recebidos.get(a.id).valor)}
    }
    const total=(campo)=>barbeiros.reduce((s,b)=>s+b[campo],0)
    const despesas=dados.despesas.reduce((s,d)=>s+Number(d.valor),0)
    return {barbeiros,previstos:total('previstos'),concluidos:total('concluidos'),receitaPrevista:total('receitaPrevista'),receitaRecebida:total('receitaRecebida'),despesas,saldo:total('receitaRecebida')-despesas}
  },[barbers,dados,recebidos])
  async function executar(fn){if(ocupado)return;setOcupado(true);setErro('');try{await fn();await carregar()}catch(e){console.error(e);setErro(e.message)}finally{setOcupado(false)}}
  async function salvarDespesa(e){e.preventDefault();if(!descricao.trim()||Number(valor)<=0)return;await executar(async()=>{
    await adicionarDespesa({descricao:descricao.trim(),tipo,categoria,valor:Number(valor),competencia:`${mes}-01`,recorrente,ativo:true,dia_vencimento:recorrente?Number(dia):null});setDescricao('');setValor('')
  })}
  return <section className="admin-wrap finance-wrap">
    <div className="section-title"><span>GESTÃO FINANCEIRA</span><h2>Resultado da barbearia</h2><p>Receita prevista não é receita recebida. Marque o atendimento quando o serviço for realizado e pago.</p></div>
    <div className="admin-toolbar card"><label>Mês <input type="month" aria-label="Mês do financeiro" value={mes} onChange={e=>setMes(e.target.value)}/></label><button onClick={carregar} disabled={loading||ocupado}><RefreshCw size={16}/> Atualizar</button></div>
    {erro&&<p className="admin-error" role="alert">{erro}</p>}
    {loading?<p className="empty">Carregando resultados...</p>:<>
      <div className="finance-kpis">
        <div className="stat card"><span>{resumo.previstos}</span><small>agendados</small></div>
        <div className="stat card"><span>{resumo.concluidos}</span><small>concluídos / pagos</small></div>
        <div className="stat card"><span>{moeda(resumo.receitaPrevista)}</span><small>faturamento previsto</small></div>
        <div className="stat card"><span>{moeda(resumo.receitaRecebida)}</span><small>faturamento registrado</small></div>
      </div>
      <div className="finance-barber-grid">{resumo.barbeiros.map(b=><div className="card finance-barber" key={b.id}><div className="agenda-head"><div className="avatar small">{b.nome.slice(0,2).toUpperCase()}</div><strong>{b.nome}</strong></div><div><b>{b.concluidos}</b> realizados de {b.previstos} agendados</div><div>Produção recebida: <strong>{moeda(b.receitaRecebida)}</strong></div><small>Previsto: {moeda(b.receitaPrevista)}</small></div>)}</div>
      <div className="card finance-summary"><h3><BarChart3 size={20}/> Resumo do mês</h3><div><span>Receita registrada</span><strong>{moeda(resumo.receitaRecebida)}</strong></div><div><span>Despesas compartilhadas</span><strong>{moeda(resumo.despesas)}</strong></div>{dbHabilitado&&<><div><span>Mensalidades do clube recebidas (compartilhadas)</span><strong>{moeda(receitaClube)}</strong></div><div className="finance-balance"><span>Total recebido (avulsos + Clube)</span><strong>{moeda(resumo.receitaRecebida+receitaClube)}</strong></div><div className="finance-balance"><span>Resultado operacional estimado</span><strong className={resumo.receitaRecebida+receitaClube-resumo.despesas<0?'finance-negative':'finance-positive'}>{moeda(resumo.receitaRecebida+receitaClube-resumo.despesas)}</strong></div></>}{!dbHabilitado&&<div className="finance-balance"><span>Resultado operacional estimado</span><strong className={resumo.saldo<0?'finance-negative':'finance-positive'}>{moeda(resumo.saldo)}</strong></div>}<p className="finance-note">Cortes do clube não entram como receita avulsa. O valor das assinaturas é compartilhado e ainda não é distribuído entre equipes. Não calculamos lucro individual sem definir o rateio de custos e receitas. Não inclui comissões, impostos ou outras despesas ainda não informadas. Despesas recorrentes contam no mês mesmo sem registro de pagamento.</p></div>
      <div className="card finance-section"><h3>Registrar atendimentos realizados</h3><p className="finance-note">Ao concluir, o valor é lançado no financeiro. Use apenas quando o atendimento foi realizado e recebido.</p>
        <div className="appointments">{dados.agenda.map(a=><article className="appointment-row" key={a.id}><time>{hora(a.inicio)}</time><div className="appointment-details"><strong>{a.barbeiros?.nome||'Profissional'} · {a.servicos?.nome||'Serviço'}</strong><span>{a.assinatura_id_beta7?'Clube (não cobrar novamente)':moeda(a.servicos?.preco)}</span><small>{recebidos.has(a.id)?`Recebido: ${moeda(recebidos.get(a.id).valor)}`:'Aguardando conclusão'}</small></div>{recebidos.has(a.id)?<button disabled={ocupado} title="Desfazer conclusão" onClick={()=>{if(window.confirm('Desfazer o registro de recebimento?'))executar(()=>removerRecebimento(a.id))}}><Undo2 size={17}/></button>:<button disabled={ocupado} title="Concluir e registrar recebimento" onClick={()=>{const v=window.prompt('Valor efetivamente recebido (R$):',String(a.assinatura_id_beta7?0:(a.servicos?.preco??0)));if(v!==null&&Number(v.replace(',','.'))>=0)executar(()=>concluirAtendimento(a,Number(v.replace(',','.'))))}}><CheckCircle2 size={18}/></button>}</article>)}{!dados.agenda.length&&<p className="empty">Nenhum agendamento neste mês.</p>}</div>
      </div>
      <div className="card finance-section"><h3>Contas fixas e variáveis</h3><form className="finance-form" onSubmit={salvarDespesa}><label>Descrição<input required maxLength={120} placeholder="Ex.: Aluguel, produtos, energia" value={descricao} onChange={e=>setDescricao(e.target.value)}/></label><label>Tipo<select value={tipo} onChange={e=>setTipo(e.target.value)}><option value="fixa">Fixa</option><option value="variavel">Variável</option></select></label><label>Categoria<select value={categoria} onChange={e=>setCategoria(e.target.value)}>{['Aluguel','Energia','Água','Internet','Salários','Produtos','Manutenção','Impostos','Outros'].map(c=><option key={c}>{c}</option>)}</select></label><label>Valor (R$)<input type="number" step="0.01" min="0.01" required value={valor} onChange={e=>setValor(e.target.value)}/></label><label className="finance-check"><input type="checkbox" checked={recorrente} onChange={e=>setRecorrente(e.target.checked)}/> Repetir nos próximos meses</label>{recorrente&&<label>Dia do vencimento<input type="number" min="1" max="28" value={dia} onChange={e=>setDia(e.target.value)}/></label>}<button className="primary" type="submit" disabled={ocupado}><Plus size={16}/> Adicionar despesa</button></form>
        <div className="appointments">{dados.despesas.map(d=><article className="appointment-row" key={d.id}><div className="appointment-details"><strong>{d.descricao}</strong><span>{d.categoria} · {d.tipo==='fixa'?'Fixa':'Variável'}{d.recorrente?' · recorrente':''}</span><small>{moeda(d.valor)}</small></div><button title="Excluir despesa" disabled={ocupado} onClick={()=>{if(window.confirm(d.recorrente?'Excluir esta despesa recorrente de todos os meses?':'Excluir esta despesa?'))executar(()=>excluirDespesa(d.id))}}><Trash2 size={17}/></button></article>)}{!dados.despesas.length&&<p className="empty">Nenhuma despesa cadastrada.</p>}</div>
      </div>
    </>}
  </section>
}
