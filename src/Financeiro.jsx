// BETA7_V3_PERMISSOES_RAF_CARIBE_DAN_FABSON
import { useCallback, useEffect, useMemo, useState } from 'react'
import { BarChart3, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { buscarFinanceiro, concluirAtendimento, adicionarDespesa, excluirDespesa, resumoClubeMensal, receitaAvulsaMensal, definirSituacaoAtendimento, cancelarReservaAdministrativa } from './financeiroApi'
import {dbHabilitado} from './beta7Api'

const moeda = n => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(n)||0)
const mesAtual=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bahia',year:'numeric',month:'2-digit'}).format(new Date()).slice(0,7)
const hora = v => new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).format(new Date(v))
export default function Financeiro({barbers,equipe}) {
  const [mes,setMes]=useState(mesAtual)
  const [dados,setDados]=useState({agenda:[],recebimentos:[],despesas:[],situacoes:[]})
  const [loading,setLoading]=useState(true)
  const [avulsoRecebido,setAvulsoRecebido]=useState(0)
  const [clube,setClube]=useState({assinantes_ativos:0,mensalidades_pagas:0,mensalidades_pendentes:0,valor_previsto:0,valor_recebido:0,valor_pendente:0})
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
    try {const [d,clube,avulso]=await Promise.all([buscarFinanceiro(mes,barbers.map(b=>b.id)),resumoClubeMensal(mes),receitaAvulsaMensal(mes)]);setDados(d);setClube(clube);setAvulsoRecebido(avulso)}
    catch(e){console.error(e);setErro(`Não foi possível carregar o financeiro: ${e.message}. Verifique se o SQL desta atualização foi executado e se o site recebeu a publicação.`)}
    finally{setLoading(false)}
  },[mes,barbers,equipe])
  useEffect(()=>{carregar()},[carregar])
  const totaisOrigem=useMemo(()=>({clube:dados.agenda.filter(a=>!!a.assinatura_id_beta7).length,avulso:dados.agenda.filter(a=>!a.assinatura_id_beta7).length}),[dados.agenda])
  const recebidos = useMemo(()=>new Map(dados.recebimentos.map(r=>[r.agendamento_id,r])),[dados.recebimentos])
  const situacoes = useMemo(()=>new Map((dados.situacoes||[]).map(r=>[r.agendamento_id,r.situacao])),[dados.situacoes])
  const resumo = useMemo(()=>{
    const barbeiros = barbers.map(b=>({id:b.id,nome:b.name,previstos:0,concluidos:0,receitaPrevista:0,receitaRecebida:0}))
    const byId = new Map(barbeiros.map(b=>[b.id,b]))
    for (const a of dados.agenda){
      let b=byId.get(a.barbeiro_id)
      if(!b){b={id:a.barbeiro_id,nome:a.barbeiros?.nome||'Profissional',previstos:0,concluidos:0,receitaPrevista:0,receitaRecebida:0};barbeiros.push(b);byId.set(b.id,b)}
      b.previstos++;b.receitaPrevista+=a.assinatura_id_beta7?0:Number(a.servicos?.preco||0)
      if(situacoes.get(a.id)==='concluido') b.concluidos++
      if(recebidos.has(a.id)) b.receitaRecebida+=Number(recebidos.get(a.id).valor)
    }
    const total=(campo)=>barbeiros.reduce((s,b)=>s+b[campo],0)
    const despesas=dados.despesas.reduce((s,d)=>s+Number(d.valor),0)
    return {barbeiros,previstos:total('previstos'),concluidos:total('concluidos'),receitaPrevista:total('receitaPrevista'),receitaRecebida:total('receitaRecebida'),despesas,saldo:total('receitaRecebida')-despesas}
  },[barbers,dados,recebidos,situacoes])
  async function executar(fn){if(ocupado)return;setOcupado(true);setErro('');try{await fn();await carregar()}catch(e){console.error(e);setErro(e.message)}finally{setOcupado(false)}}
  async function salvarDespesa(e){e.preventDefault();if(!descricao.trim()||Number(valor)<=0)return;await executar(async()=>{
    await adicionarDespesa({descricao:descricao.trim(),tipo,categoria,valor:Number(valor),competencia:`${mes}-01`,recorrente,ativo:true,dia_vencimento:recorrente?Number(dia):null});setDescricao('');setValor('')
  })}
  return <section className="admin-wrap finance-wrap">
    <div className="section-title"><span>GESTÃO FINANCEIRA</span><h2>Resultado da barbearia</h2><p>Marque se o serviço foi realizado. O pagamento é registrado separadamente.</p></div>
    <div className="admin-toolbar card"><label>Mês <input type="month" aria-label="Mês do financeiro" value={mes} onChange={e=>setMes(e.target.value)}/></label><button onClick={carregar} disabled={loading||ocupado}><RefreshCw size={16}/> Atualizar</button></div>
    {erro&&<p className="admin-error" role="alert">{erro}</p>}
    {loading?<p className="empty">Carregando resultados...</p>:<>
      <div className="finance-kpis">
        <div className="stat card"><span>{resumo.previstos}</span><small>agendados</small></div>
        <div className="stat card"><span>{totaisOrigem.clube}</span><small>agendamentos do Clube</small></div>
        <div className="stat card"><span>{totaisOrigem.avulso}</span><small>agendamentos avulsos</small></div>
        <div className="stat card"><span>{resumo.concluidos}</span><small>atendimentos concluídos</small></div>
        <div className="stat card"><span>{moeda(resumo.receitaPrevista)}</span><small>previsão avulsa (não recebida)</small></div>
        <div className="stat card"><span>{moeda(avulsoRecebido)}</span><small>recebido de atendimentos avulsos</small></div>
      </div>
      {dbHabilitado&&<div className="card finance-section" style={{marginTop:16}}>
        <h3><BarChart3 size={20}/> Receita do Clube BETA 7</h3>
        <p className="finance-note">Previsto = mensalidades dos assinantes ativos. Recebido = pagamentos confirmados. Pendente = assinantes ativos sem mensalidade paga. Cancelamentos não apagam recebimentos históricos.</p>
        <div className="finance-kpis">
          <div className="stat card"><span>{moeda(clube.valor_previsto)}</span><small>Clube · previsão mensal</small></div>
          <div className="stat card"><span>{moeda(clube.valor_recebido)}</span><small>Clube · recebido</small></div>
          <div className="stat card"><span>{moeda(clube.valor_pendente)}</span><small>Clube · pendente</small></div>
          <div className="stat card"><span>{clube.assinantes_ativos}</span><small>assinantes ativos</small></div>
          <div className="stat card"><span>{clube.mensalidades_pagas}</span><small>mensalidades pagas</small></div>
          <div className="stat card"><span>{clube.mensalidades_pendentes}</span><small>mensalidades pendentes</small></div>
        </div>
        <div className="finance-summary" style={{marginTop:12}}>
          <div><span>Avulso · previsão (não recebida)</span><strong>{moeda(resumo.receitaPrevista)}</strong></div>
          <div><span>Avulso · pagamentos registrados</span><strong>{moeda(avulsoRecebido)}</strong></div>
          <div><span>Clube · pagamentos confirmados</span><strong>{moeda(clube.valor_recebido)}</strong></div>
          <div className="finance-balance"><span>Total registrado (Clube + avulso)</span><strong>{moeda(avulsoRecebido+clube.valor_recebido)}</strong></div>
        </div>
      </div>}
      <div className="finance-barber-grid">{resumo.barbeiros.map(b=><div className="card finance-barber" key={b.id}><div className="agenda-head"><div className="avatar small">{b.nome.slice(0,2).toUpperCase()}</div><strong>{b.nome}</strong></div><div><b>{b.concluidos}</b> realizados de {b.previstos} agendados</div><div>Produção recebida: <strong>{moeda(b.receitaRecebida)}</strong></div><small>Previsto: {moeda(b.receitaPrevista)}</small></div>)}</div>
      <div className="card finance-summary"><h3><BarChart3 size={20}/> Resumo do mês</h3><div><span>Receita avulsa recebida</span><strong>{moeda(avulsoRecebido)}</strong></div><div><span>Despesas compartilhadas</span><strong>{moeda(resumo.despesas)}</strong></div>{dbHabilitado&&<><div><span>Mensalidades do clube recebidas (compartilhadas)</span><strong>{moeda(clube.valor_recebido)}</strong></div><div className="finance-balance"><span>Total recebido (avulsos + Clube)</span><strong>{moeda(avulsoRecebido+clube.valor_recebido)}</strong></div><div className="finance-balance"><span>Resultado operacional estimado</span><strong className={avulsoRecebido+clube.valor_recebido-resumo.despesas<0?'finance-negative':'finance-positive'}>{moeda(avulsoRecebido+clube.valor_recebido-resumo.despesas)}</strong></div></>}{!dbHabilitado&&<div className="finance-balance"><span>Resultado operacional estimado</span><strong className={resumo.saldo<0?'finance-negative':'finance-positive'}>{moeda(resumo.saldo)}</strong></div>}<p className="finance-note">Agendamento por si só não é receita. Reservas canceladas saem dos totais de agenda, e pagamentos já registrados continuam no histórico até estorno formal. Cortes do clube não entram como receita avulsa. O valor das assinaturas é compartilhado e ainda não é distribuído entre equipes. Não calculamos lucro individual sem definir o rateio de custos e receitas. Não inclui comissões, impostos ou outras despesas ainda não informadas. Despesas recorrentes contam no mês mesmo sem registro de pagamento.</p></div>
      <div className="card finance-section"><h3>Situação dos atendimentos</h3><p className="finance-note">Cada reserva indica se veio do Clube ou é avulsa. Selecione Concluído, Não concluído ou Pendente. Cancelamentos e remarcações devem ser feitos pela agenda. Marcar não concluído não apaga um pagamento já recebido nem libera automaticamente o horário.</p>
        <div className="appointments">{dados.agenda.map(a=><article className="appointment-row" key={a.id}>
          <time>{hora(a.inicio)}</time>
          <div className="appointment-details">
            <strong>{a.barbeiros?.nome||'Profissional'} · {a.servicos?.nome||'Serviço'}</strong>
            <span style={{fontWeight:700,color:a.assinatura_id_beta7?'#deb86b':'#b8c0cb'}}>{a.assinatura_id_beta7?'★ AGENDAMENTO DO CLUBE':'AGENDAMENTO AVULSO'}</span>
            <small>{a.assinatura_id_beta7?'Corte incluso na assinatura — R$ 0,00 de cobrança neste atendimento':`Preço do serviço: ${moeda(a.servicos?.preco)} (não significa pagamento recebido)`}</small>
            <small>{a.assinatura_id_beta7?'Receita da assinatura contabilizada uma única vez na mensalidade':recebidos.has(a.id)?`Pagamento registrado: ${moeda(recebidos.get(a.id).valor)}`:'Pagamento avulso não registrado'}</small>
          </div>
          <label style={{display:'flex',flexDirection:'column',gap:4,minWidth:145}}>
            <small>Status do atendimento</small>
            <select aria-label={`Situação do atendimento de ${a.barbeiros?.nome||'profissional'} em ${hora(a.inicio)}`}
              value={situacoes.get(a.id)||'pendente'} disabled={ocupado}
              onChange={e=>{const proxima=e.target.value;if(window.confirm(`Alterar situação para ${proxima.replace('_',' ')}?\nO pagamento não será apagado.`))executar(()=>definirSituacaoAtendimento(a.id,proxima))}}>
              <option value="pendente">Pendente</option>
              <option value="concluido">Concluído</option>
              <option value="nao_concluido">Não concluído</option>
            </select>
          </label>
          <button type="button" disabled={ocupado} title="Cancelar reserva e liberar horário, preservando histórico e pagamentos" onClick={()=>{if(window.confirm('Cancelar esta reserva?\n\nEla deixará de contar como agendamento ativo e o horário será liberado. O pagamento, se houver, NÃO será estornado automaticamente.'))executar(()=>cancelarReservaAdministrativa(a.id))}}>Cancelar reserva</button>
          {!a.assinatura_id_beta7&&!recebidos.has(a.id)&&<button type="button" disabled={ocupado} title="Registrar pagamento avulso" onClick={()=>{const v=window.prompt('Valor recebido pelo serviço (R$):',String(a.servicos?.preco??0));if(v!==null&&Number(v.replace(',','.'))>=0)executar(()=>concluirAtendimento(a,Number(v.replace(',','.'))))}}>Registrar pagamento</button>}
        </article>)}{!dados.agenda.length&&<p className="empty">Nenhum agendamento neste mês.</p>}</div>
      </div>
      <div className="card finance-section"><h3>Contas fixas e variáveis</h3><form className="finance-form" onSubmit={salvarDespesa}><label>Descrição<input required maxLength={120} placeholder="Ex.: Aluguel, produtos, energia" value={descricao} onChange={e=>setDescricao(e.target.value)}/></label><label>Tipo<select value={tipo} onChange={e=>setTipo(e.target.value)}><option value="fixa">Fixa</option><option value="variavel">Variável</option></select></label><label>Categoria<select value={categoria} onChange={e=>setCategoria(e.target.value)}>{['Aluguel','Energia','Água','Internet','Salários','Produtos','Manutenção','Impostos','Outros'].map(c=><option key={c}>{c}</option>)}</select></label><label>Valor (R$)<input type="number" step="0.01" min="0.01" required value={valor} onChange={e=>setValor(e.target.value)}/></label><label className="finance-check"><input type="checkbox" checked={recorrente} onChange={e=>setRecorrente(e.target.checked)}/> Repetir nos próximos meses</label>{recorrente&&<label>Dia do vencimento<input type="number" min="1" max="28" value={dia} onChange={e=>setDia(e.target.value)}/></label>}<button className="primary" type="submit" disabled={ocupado}><Plus size={16}/> Adicionar despesa</button></form>
        <div className="appointments">{dados.despesas.map(d=><article className="appointment-row" key={d.id}><div className="appointment-details"><strong>{d.descricao}</strong><span>{d.categoria} · {d.tipo==='fixa'?'Fixa':'Variável'}{d.recorrente?' · recorrente':''}</span><small>{moeda(d.valor)}</small></div><button title="Excluir despesa" disabled={ocupado} onClick={()=>{if(window.confirm(d.recorrente?'Excluir esta despesa recorrente de todos os meses?':'Excluir esta despesa?'))executar(()=>excluirDespesa(d.id))}}><Trash2 size={17}/></button></article>)}{!dados.despesas.length&&<p className="empty">Nenhuma despesa cadastrada.</p>}</div>
      </div>
    </>}
  </section>
}
