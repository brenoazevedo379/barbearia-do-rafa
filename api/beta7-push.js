// BETA7 Web Push — Vercel Node Function. Segredos somente nas variaveis do Vercel.
import { createClient } from '@supabase/supabase-js'
import webpush from 'web-push'
import crypto from 'node:crypto'

const asText = (v) => String(v ?? '')
const projectUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const publicKey = process.env.BETA7_VAPID_PUBLIC_KEY
const privateKey = process.env.BETA7_VAPID_PRIVATE_KEY
const webhookSecret = process.env.BETA7_PUSH_WEBHOOK_SECRET
const contact = process.env.BETA7_PUSH_CONTACT || 'mailto:studiorafabarber@gmail.com'
const configured = Boolean(projectUrl && serviceKey && publicKey && privateKey && webhookSecret)

function send(res, status, data) {
  res.setHeader('Cache-Control', 'no-store')
  return res.status(status).json(data)
}
function safeEqual(a, b) {
  const x = Buffer.from(asText(a))
  const y = Buffer.from(asText(b))
  return x.length > 15 && x.length === y.length && crypto.timingSafeEqual(x, y)
}
function adminClient() {
  return createClient(projectUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
}
function ensurePush() {
  webpush.setVapidDetails(contact, publicKey, privateKey)
}
function validSubscription(value) {
  if (!value || typeof value !== 'object' || !value.keys || typeof value.endpoint !== 'string') return false
  let url
  try { url = new URL(value.endpoint) } catch { return false }
  if (url.protocol !== 'https:' || value.endpoint.length > 2000 || !asText(value.keys.auth) || !asText(value.keys.p256dh)) return false
  // Somente endpoints de provedores de Web Push conhecidos; reduz risco de SSRF.
  const hosts = ['fcm.googleapis.com','fcm-xm.googleapis.com','updates.push.services.mozilla.com','push.services.mozilla.com','web.push.apple.com']
  return hosts.includes(url.hostname)
}
function getBody(req) {
  if (!req.body) return {}
  if (typeof req.body === 'string') { try { return JSON.parse(req.body) } catch { return {} } }
  return req.body
}
async function authorizedUser(db, req) {
  const token = asText(req.headers.authorization).match(/^Bearer\s+(.+)$/i)?.[1]
  if (!token) return null
  const { data: { user } = {}, error } = await db.auth.getUser(token)
  if (error || !user) return null
  const { data: profile, error: profileError } = await db.from('perfis_beta7')
    .select('papel, equipe_id, ativo').eq('usuario_id', user.id).maybeSingle()
  if (profileError) throw profileError
  if (profile?.ativo && ['socio', 'tecnico'].includes(profile.papel)) return user.id
  const { data: staff, error: staffError } = await db.from('beta7_push_profissionais')
    .select('ativo').eq('usuario_id', user.id).maybeSingle()
  if (staffError) throw staffError
  return staff?.ativo ? user.id : null
}
function timeBahia(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'horário marcado'
  return new Intl.DateTimeFormat('pt-BR', { timeZone:'America/Bahia', day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' }).format(date)
}

async function notifyNewBooking(db, input) {
  // Formato padrao dos Database Webhooks do Supabase (somente INSERT).
  if (input.type !== 'INSERT' || input.table !== 'agendamentos' || input.schema !== 'public') return { ignored: true }
  const appointment = input.record
  if (!appointment?.id || !appointment?.barbeiro_id || appointment.status !== 'confirmado') return { ignored: true }
  const { data: membership, error: e1 } = await db.from('barbeiro_equipes_beta7')
    .select('equipe_id').eq('barbeiro_id', appointment.barbeiro_id).maybeSingle()
  if (e1) throw e1
  if (!membership?.equipe_id) return { ignored: true, reason: 'barbeiro sem equipe' }
  const { data: barber, error: e2 } = await db.from('barbeiros')
    .select('nome').eq('id', appointment.barbeiro_id).single()
  if (e2) throw e2

  // Socio da equipe + usuarios tecnicos opt-in; contas de barbeiros cadastradas futuramente.
  const { data: profiles, error: e3 } = await db.from('perfis_beta7')
    .select('usuario_id,equipe_id,papel').eq('ativo', true).in('papel', ['socio','tecnico'])
  if (e3) throw e3
  const recipients = new Set((profiles || [])
    .filter(p => p.papel === 'tecnico' || (p.papel === 'socio' && p.equipe_id === membership.equipe_id))
    .map(p => p.usuario_id))
  const { data: staff, error: e4 } = await db.from('beta7_push_profissionais')
    .select('usuario_id').eq('barbeiro_id', appointment.barbeiro_id).eq('ativo', true)
  if (e4) throw e4
  for (const p of staff || []) recipients.add(p.usuario_id)
  if (!recipients.size) return { sent: 0, reason: 'sem destinatarios ativos' }

  const { data: subs, error: e5 } = await db.from('beta7_push_inscricoes')
    .select('endpoint,inscricao').eq('ativo', true).in('usuario_id', [...recipients])
  if (e5) throw e5
  if (!subs?.length) return { sent: 0, reason: 'sem celulares inscritos' }
  ensurePush()
  let sent = 0
  let failed = 0
  for (const item of subs) {
    // Claim atomico: impede reenvios por duplicacao do webhook.
    const { error: claimError } = await db.from('beta7_push_envios')
      .insert({agendamento_id: appointment.id, endpoint: item.endpoint})
    if (claimError?.code === '23505') continue
    if (claimError) throw claimError
    try {
      const message = JSON.stringify({
        title: 'BETA 7 BARBER • Novo agendamento',
        body: `${barber.nome} • ${timeBahia(appointment.inicio)}. Abra o painel para ver os detalhes.`,
        url: '/', tag: `beta7-${appointment.id}`,
      })
      await webpush.sendNotification(item.inscricao, message, { TTL: 60*60*24, urgency: 'normal' })
      await db.from('beta7_push_envios').update({enviado_em:new Date().toISOString()})
        .eq('agendamento_id', appointment.id).eq('endpoint', item.endpoint)
      sent++
    } catch (error) {
      failed++
      const gone = [404, 410].includes(error?.statusCode)
      await db.from('beta7_push_envios').update({erro:asText(error?.message).slice(0,400)})
        .eq('agendamento_id',appointment.id).eq('endpoint', item.endpoint)
      if (gone) await db.from('beta7_push_inscricoes').update({ativo:false}).eq('endpoint',item.endpoint)
      console.warn('BETA7 Web Push falhou:', error?.statusCode || 'erro de rede')
    }
  }
  return { sent, failed }
}

export default async function handler(req, res) {
  if (req.method === 'GET') return send(res, 200, { enabled: configured, publicKey: configured ? publicKey : null })
  if (req.method !== 'POST') return send(res, 405, { error: 'Método não permitido.' })
  if (!configured) return send(res, 503, { error: 'Web Push ainda não configurado no servidor.' })
  try {
    const db = adminClient()
    const data = getBody(req)
    if (data.type === 'INSERT' || data.action === 'webhook') {
      if (!safeEqual(req.headers['x-beta7-push-secret'], webhookSecret)) return send(res, 401, { error: 'Não autorizado.' })
      return send(res, 200, await notifyNewBooking(db, data.payload || data))
    }
    if (data.action !== 'subscribe' && data.action !== 'unsubscribe') return send(res, 400, { error: 'Ação desconhecida.' })
    const userId = await authorizedUser(db, req)
    if (!userId) return send(res, 403, { error: 'Conta ainda não autorizada para receber notificações.' })
    if (data.action === 'subscribe') {
      if (!validSubscription(data.subscription)) return send(res, 400, { error: 'Inscrição de push inválida.' })
      const { error } = await db.from('beta7_push_inscricoes').upsert({
        endpoint: data.subscription.endpoint, usuario_id: userId,
        inscricao: data.subscription, ativo: true, atualizado_em: new Date().toISOString(),
      }, { onConflict: 'endpoint' })
      if (error) throw error
      return send(res, 200, { ok: true })
    }
    if (typeof data.endpoint !== 'string') return send(res, 400, { error: 'Endpoint inválido.' })
    const { error } = await db.from('beta7_push_inscricoes').delete()
      .eq('endpoint', data.endpoint).eq('usuario_id', userId)
    if (error) throw error
    return send(res, 200, { ok: true })
  } catch (error) {
    console.error('BETA7 push:', error?.message)
    return send(res, 500, { error: 'Falha ao configurar ou entregar notificação.' })
  }
}
