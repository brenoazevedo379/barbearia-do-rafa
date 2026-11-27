import { dbHabilitado } from './beta7Api'
import { supabase } from './supabase'

export async function buscarBarbeiros() {
  const { data, error } = await supabase.from('barbeiros')
    .select('id, nome, especialidade, foto_url').eq('ativo', true).order('nome')
  if (error) throw error
  return dbHabilitado ? data.filter(b=>['rafael','fabson','danilo','caribé'].includes(b.nome.trim().toLocaleLowerCase('pt-BR'))) : data
}
export async function buscarServicos() {
  const { data, error } = await supabase.from('servicos')
    .select(dbHabilitado ? 'id, nome, preco, duracao_minutos, clube_elegivel' : 'id, nome, preco, duracao_minutos').eq('ativo', true).order('nome')
  if (error) throw error
  return data
}
export async function buscarHorariosOcupados(barbeiroId, data) {
  const result = await supabase.rpc(dbHabilitado ? 'beta7_horarios_ocupados' : 'horarios_ocupados', {
    p_barbeiro_id: barbeiroId, p_data: data,
  })
  if (result.error) throw result.error
  return result.data || []
}
export async function criarAgendamento({ barbeiroId, servicoId, clienteNome, clienteWhatsapp, inicio, usarClube=false }) {
  const funcao = dbHabilitado && usarClube ? 'beta7_reservar_assinante' : dbHabilitado ? 'beta7_criar_agendamento' : 'criar_agendamento'
  const { data, error } = await supabase.rpc(funcao, {
    p_barbeiro_id: barbeiroId,
    p_servico_id: servicoId,
    p_cliente_nome: clienteNome,
    p_cliente_whatsapp: clienteWhatsapp,
    p_inicio: inicio,
    ...(dbHabilitado && !usarClube ? { p_usar_clube: false } : {}),
  })
  if (error) throw error
  return data
}
