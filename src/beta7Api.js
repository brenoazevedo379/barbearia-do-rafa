import { supabase } from './supabase'
export const dbHabilitado = import.meta.env.VITE_BETA7_DB_READY !== 'false'
export const hojeBahia = () => new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bahia',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
export const mesBahia = () => hojeBahia().slice(0,7)
export const soDigitos = v => String(v||'').replace(/\D/g,'')
export const whatsappBR = v => {const n=soDigitos(v);return n.length===10||n.length===11 ? `55${n}`:n}
function result({data,error}){if(error)throw error;return data}
export async function perfilEquipe(){return dbHabilitado?result(await supabase.rpc('beta7_equipe_admin')):null}
export async function obterEquipeBarbeiros(){return dbHabilitado?(result(await supabase.from('barbeiro_equipes_beta7').select('barbeiro_id,equipe_id'))||[]):[]}
export async function buscarDisponibilidade(id,data){return dbHabilitado?(result(await supabase.rpc('beta7_disponibilidade_publica',{p_barbeiro_id:id,p_data:data}))||[]):[{hora_inicio:'09:00',hora_fim:'20:00'}]}
export async function salvarDisponibilidade(id,data,faixas){return result(await supabase.rpc('beta7_salvar_disponibilidade',{p_barbeiro_id:id,p_data:data,p_faixas:faixas}))}
export async function consultarClube(nome,whatsapp,data){return result(await supabase.rpc('beta7_consultar_assinatura',{p_nome:nome.trim(),p_whatsapp:soDigitos(whatsapp),p_data:data}))}
export async function listarAssinantes(mes){return result(await supabase.rpc('beta7_admin_listar_assinantes',{p_competencia:`${mes}-01`}))||[]}
export async function cadastrarAssinante(nome,whatsapp,plano){return result(await supabase.rpc('beta7_admin_cadastrar_assinante',{p_nome:nome.trim(),p_whatsapp:soDigitos(whatsapp),p_plano:plano}))}
export async function confirmarMensalidade(clienteId,mes){return result(await supabase.rpc('beta7_admin_confirmar_mensalidade',{p_cliente_id:clienteId,p_competencia:`${mes}-01`}))}
export async function removerAssinante(clienteId){return result(await supabase.rpc('beta7_admin_remover_assinante',{p_cliente_id:clienteId}))}


// Calendario mensal de plantoes policiais (somente administradores autorizados).
export async function diasPlantaoMes(id, mes) {return result(await supabase.rpc('beta7_admin_dias_plantao_mes', {p_barbeiro_id:id,p_mes:`${mes}-01`}))||[]}
export async function salvarPlantoesMes(id,mes,dias){return result(await supabase.rpc('beta7_admin_salvar_plantoes_mes',{p_barbeiro_id:id,p_mes:`${mes}-01`,p_dias:dias}))}
