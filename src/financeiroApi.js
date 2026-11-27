import {dbHabilitado} from './beta7Api'
import { supabase } from './supabase'

export function periodoMes(mes) {
  const [ano, numero] = mes.split('-').map(Number)
  if (!ano || numero < 1 || numero > 12) throw new Error('Mês inválido')
  return {
    inicio: `${mes}-01T00:00:00-03:00`,
    fim: `${ano + (numero === 12 ? 1 : 0)}-${String(numero === 12 ? 1 : numero + 1).padStart(2,'0')}-01T00:00:00-03:00`
  }
}
export async function buscarFinanceiro(mes,ids) {
  const {inicio, fim} = periodoMes(mes)
  let agendaQuery=supabase.from('agendamentos').select(dbHabilitado?'id, barbeiro_id, inicio, status, assinatura_id_beta7, barbeiros(nome), servicos(nome, preco)':'id, barbeiro_id, inicio, status, barbeiros(nome), servicos(nome, preco)').gte('inicio',inicio).lt('inicio',fim).neq('status','cancelado').order('inicio')
  if(Array.isArray(ids)){if(ids.length)agendaQuery=agendaQuery.in('barbeiro_id',ids);else return {agenda:[],recebimentos:[],despesas:[]}}
  const [agenda, recebimentos, despesas] = await Promise.all([
    agendaQuery,
    supabase.from('recebimentos').select('agendamento_id, valor, pago_em').gte('pago_em',inicio).lt('pago_em',fim),
    supabase.from('despesas').select('id, descricao, categoria, tipo, valor, competencia, recorrente, ativo, dia_vencimento').or(`competencia.eq.${mes}-01,recorrente.eq.true`).order('descricao')
  ])
  for (const r of [agenda,recebimentos,despesas]) if(r.error) throw r.error
  const despesasDoMes = (despesas.data||[]).filter(d => d.recorrente ? d.ativo && d.competencia <= `${mes}-01` : d.competencia === `${mes}-01`)
  return {agenda: agenda.data||[], recebimentos:recebimentos.data||[], despesas:despesasDoMes}
}
export async function concluirAtendimento(agendamento, valor) {
  const {error} = await supabase.from('recebimentos').insert({agendamento_id:agendamento.id,valor:Number(valor)})
  if(error) throw error
}
export async function removerRecebimento(id) {
  const {error} = await supabase.from('recebimentos').delete().eq('agendamento_id',id)
  if(error) throw error
}
export async function adicionarDespesa(d) {
  const {error} = await supabase.from('despesas').insert(d)
  if(error) throw error
}
export async function excluirDespesa(id) {
  const {error} = await supabase.from('despesas').delete().eq('id',id)
  if(error) throw error
}

export async function receitaClubeMensal(mes){
 if(!dbHabilitado)return 0
 // A tabela de mensalidades é protegida por RLS. O painel recebe apenas
 // o total agregado, por uma função com verificação de acesso administrativo.
 const {data,error}=await supabase.rpc('beta7_admin_receita_mensalidades', {p_competencia:`${mes}-01`});
 if(error)throw error;
 return Number(data || 0);
}
