import { useEffect, useState } from 'react'
import { Bell, BellOff } from 'lucide-react'
import { supabase } from './supabase'
import './PushNotifications.css'

const ENDPOINT = '/api/beta7-push'
function urlBase64ToUint8Array(base64) {
  const padding = '='.repeat((4 - base64.length % 4) % 4)
  const data = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(data, ch => ch.charCodeAt(0))
}
async function callAction(action, more) {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.access_token) throw new Error('Faça login para ativar os avisos.')
  const result = await fetch(ENDPOINT, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify({ action, ...more }),
  })
  const body = await result.json()
  if (!result.ok) throw new Error(body.error || 'Não foi possível configurar as notificações.')
  return body
}
export default function PushNotifications() {
  const [loading, setLoading] = useState(false)
  const [supported, setSupported] = useState(true)
  const [enabled, setEnabled] = useState(false)
  const [subscribed, setSubscribed] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    const ok = typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
    if (!ok) { setSupported(false); return }
    fetch(ENDPOINT).then(r => r.json()).then(async data => {
      if (!active) return
      setEnabled(Boolean(data.enabled))
      if (data.enabled) {
        const reg = await navigator.serviceWorker.getRegistration('/')
        const sub = reg && await reg.pushManager.getSubscription()
        if (active) setSubscribed(Boolean(sub))
      }
    }).catch(() => { if (active) setMessage('Serviço de avisos ainda não disponível.') })
    return () => { active = false }
  }, [])

  async function activate() {
    setLoading(true); setMessage('')
    try {
      const response = await fetch(ENDPOINT)
      const config = await response.json()
      if (!config.enabled || !config.publicKey) throw new Error('O administrador ainda precisa configurar Web Push no Vercel.')
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') throw new Error('Permissão não concedida. Ative as notificações nas configurações do navegador.')
      const reg = await navigator.serviceWorker.register('/beta7-sw.js', { scope: '/' })
      const current = await reg.pushManager.getSubscription()
      const subscription = current || await reg.pushManager.subscribe({
        userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(config.publicKey),
      })
      await callAction('subscribe', { subscription: subscription.toJSON() })
      setSubscribed(true)
      setMessage('Avisos ativados neste aparelho!')
    } catch (error) { setMessage(error.message || 'Não foi possível ativar os avisos.') }
    finally { setLoading(false) }
  }
  async function deactivate() {
    setLoading(true); setMessage('')
    try {
      const reg = await navigator.serviceWorker.getRegistration('/')
      const sub = reg && await reg.pushManager.getSubscription()
      if (sub) { await callAction('unsubscribe', { endpoint: sub.endpoint }); await sub.unsubscribe() }
      setSubscribed(false)
      setMessage('Avisos desativados neste aparelho.')
    } catch (error) { setMessage(error.message || 'Não foi possível desativar os avisos.') }
    finally { setLoading(false) }
  }
  return <div className="beta7-push-panel" role="region" aria-label="Notificações de agendamento">
    <div className="beta7-push-panel-text"><strong><Bell size={17} /> Avisos de novos agendamentos</strong>
      <small>Ative no seu celular. As reservas da sua equipe chegam mesmo com o site fechado, se o aparelho permitir.</small>
      {!supported && <small>Este navegador não suporta Web Push. No iPhone, adicione o site à Tela de Início e abra por lá (iOS 16.4+).</small>}
      {message && <small role="status">{message}</small>}
    </div>
    {supported && <button type="button" disabled={loading || !enabled} onClick={subscribed ? deactivate : activate}>
      {subscribed ? <BellOff size={16}/> : <Bell size={16}/>}
      {loading ? 'Configurando...' : subscribed ? 'Desativar avisos' : 'Ativar avisos'}
    </button>}
    {supported && !enabled && <small className="beta7-push-config">Configuração do servidor pendente.</small>}
  </div>
}
