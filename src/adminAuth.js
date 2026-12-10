import { supabase } from './supabase'

export async function entrarAdmin(email, senha) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: senha,
  })

  if (error) throw error
  return data
}

// BETA7_V3_PERMISSOES_RAF_CARIBE_DAN_FABSON
export async function verificarAdmin() {
  const { data: usuario, error: erroUsuario } = await supabase.auth.getUser()
  if (erroUsuario || !usuario?.user) return false
  const { data: equipe, error } = await supabase.rpc('beta7_equipe_admin')
  if (error) throw error
  return ['tecnico','rafael','danilo'].includes(equipe)
}

export async function sairAdmin() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}
