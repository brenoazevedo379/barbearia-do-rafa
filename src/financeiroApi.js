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
  let situacoes = []
  if (dbHabilitado) {
    const {data,error} = await supabase.rpc('beta7_admin_situacoes_mes',{p_inicio:inicio,p_fim:fim})
    if(error) throw error
    situacoes = Array.isArray(data) ? data : []
  }
  return {agenda: agenda.data||[], recebimentos:recebimentos.data||[], despesas:despesasDoMes, situacoes}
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
 // BETA7_V3_PERMISSOES_RAF_CARIBE_DAN_FABSON
 const { data: acesso, error: erroAcesso } = await supabase.rpc('beta7_equipe_admin');
 if (erroAcesso) throw erroAcesso;
 if (acesso !== 'tecnico') return 0;
 if(!dbHabilitado)return 0
 // A tabela de mensalidades é protegida por RLS. O painel recebe apenas
 // o total agregado, por uma função com verificação de acesso administrativo.
 const {data,error}=await supabase.rpc('beta7_admin_receita_mensalidades', {p_competencia:`${mes}-01`});
 if(error)throw error;
 return Number(data || 0);
}

// A realizacao do servico e independente do pagamento.
// Nunca apaga recebimentos ao desfazer a conclusao.
export async function definirSituacaoAtendimento(id, situacao) {
  const permitidos = ['pendente', 'concluido', 'nao_concluido']
  if(!permitidos.includes(situacao)) throw new Error('Situação inválida')
  const {error} = await supabase.rpc('beta7_admin_definir_situacao',{
    p_agendamento_id:id,
    p_situacao:situacao
  })
  if(error) throw error
}

// Cancelar agendamento e liberar horario sem apagar o historico financeiro.
export async function cancelarReservaAdministrativa(id) {
  const {error} = await supabase.rpc('beta7_admin_cancelar_reserva',{p_agendamento_id:id})
  if(error) throw error
}

// Resumo administrativo: dados agregados sem SELECT publico nas mensalidades.
export async function resumoClubeMensal(mes) {
  if (!dbHabilitado) return {assinantes_ativos:0,mensalidades_pagas:0,mensalidades_pendentes:0,valor_previsto:0,valor_recebido:0,valor_pendente:0}
  const {data,error} = await supabase.rpc('beta7_admin_resumo_clube', {p_competencia:`${mes}-01`})
  if (error) throw error
  const r = data || {}
  return {
    assinantes_ativos:Number(r.assinantes_ativos||0),
    mensalidades_pagas:Number(r.mensalidades_pagas||0),
    mensalidades_pendentes:Number(r.mensalidades_pendentes||0),
    valor_previsto:Number(r.valor_previsto||0),
    valor_recebido:Number(r.valor_recebido||0),
    valor_pendente:Number(r.valor_pendente||0)
  }
}

// Recebimentos avulsos pelo mes do pagamento, independente da data da reserva.
export async function receitaAvulsaMensal(mes) {
  if (!dbHabilitado) return 0
  const {data,error}=await supabase.rpc('beta7_admin_receita_avulsa', {p_competencia:`${mes}-01`})
  if(error) throw error
  return Number(data||0)
}
