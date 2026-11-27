import {dbHabilitado} from './beta7Api'
import { supabase } from './supabase'

// A tabela só pode ser lida/cancelada por usuários que passam pelas políticas RLS.
export async function buscarAgendaAdmin(dia,ids) {
  const inicio = new Date(`${dia}T00:00:00-03:00`)
  if (Number.isNaN(inicio.getTime())) throw new Error('Data inválida')
  const fim = new Date(inicio.getTime() + 24 * 60 * 60 * 1000)
  let query = supabase
    .from('agendamentos')
    .select(`id, barbeiro_id, servico_id, cliente_nome, cliente_whatsapp, inicio, fim, status, ${dbHabilitado ? 'assinatura_id_beta7,' : ''} barbeiros(nome), servicos(nome, preco, duracao_minutos)`)
    .gte('inicio', inicio.toISOString())
    .lt('inicio', fim.toISOString())
    .eq('status', 'confirmado')
    .order('inicio', { ascending: true })
  if(Array.isArray(ids)) {if(!ids.length)return [];query=query.in('barbeiro_id',ids)}
  const {data,error}=await query
  if (error) throw error
  return data ?? []
}

export async function cancelarAgendamentoAdmin(id) {
  if(dbHabilitado){
    const {error}=await supabase.rpc('beta7_cancelar_agendamento',{p_id:id});
    if(error)throw error;
    return;
  }
  const {data,error}=await supabase.from('agendamentos')
    .update({status:'cancelado'}).eq('id',id).eq('status','confirmado').select('id');
  if(error)throw error;
  if(!data?.length)throw new Error('Sem permissão ou reserva não encontrada');
}

export async function remarcarAgendamentoAdmin(id,novoInicio){
 if(!dbHabilitado)throw new Error('Remarcacao exige atualizacao do banco');
 const {error}=await supabase.rpc('beta7_remarcar_agendamento',{p_id:id,p_novo_inicio:novoInicio});
 if(error)throw error;
}
