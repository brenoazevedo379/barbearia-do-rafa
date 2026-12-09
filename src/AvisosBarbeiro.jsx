// Portal APENAS para receber avisos: nao abre agenda ou financeiro.
import { useEffect, useState } from 'react'
import PushNotifications from './PushNotifications'
import { supabase } from './supabase'

export default function AvisosBarbeiro() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [user, setUser] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let open = true
    supabase.auth.getUser().then(({data}) => { if(open) setUser(data.user || null) })
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event, session) => {
      if(open) setUser(session?.user || null)
    })
    return () => { open = false; subscription.unsubscribe() }
  }, [])
  async function login(event) {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({ email:email.trim(), password })
      if (authError) throw authError
      setPassword('')
    } catch { setError('Não foi possível entrar. Confira o e-mail e a senha.') }
    finally { setBusy(false) }
  }
  return <main style={{minHeight:'100vh',background:'#101010',color:'#f3e9d6',padding:'48px 16px'}}>
    <div style={{maxWidth:480,margin:'0 auto',background:'#191919',border:'1px solid #6b5633',borderRadius:16,padding:24}}>
      <h1 style={{color:'#e2bc72',fontSize:22}}>BETA 7 BARBER</h1>
      <h2 style={{fontSize:18,margin:'16px 0'}}>Avisos da equipe</h2>
      <p style={{fontSize:14,lineHeight:1.5}}>Este acesso serve somente para ativar os avisos de novos agendamentos no celular. Não permite consultar dados financeiros.</p>
      {user ? <>
        <p style={{fontSize:13}}>Conectado como <strong>{user.email}</strong></p>
        <PushNotifications />
        <button type="button" onClick={()=>supabase.auth.signOut()} style={{padding:10,background:'#3d3529',color:'#f3e9d6',border:0,borderRadius:8}}>Sair deste aparelho</button>
      </> : <form onSubmit={login} style={{display:'grid',gap:12}}>
        <label>E-mail<input type="email" required autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} style={{display:'block',width:'100%',padding:12,marginTop:5}}/></label>
        <label>Senha<input type="password" required autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} style={{display:'block',width:'100%',padding:12,marginTop:5}}/></label>
        <button disabled={busy} type="submit" style={{padding:12,background:'#e2bc72',border:0,borderRadius:10,fontWeight:700}}>{busy?'Entrando...':'Entrar'}</button>
        {error && <p role="alert" style={{color:'#ffb6a3'}}>{error}</p>}
      </form>}
      <small style={{display:'block',marginTop:16,color:'#bdb7ac'}}>No iPhone: abra o site no Safari e adicione à Tela de Início. Depois abra o ícone e ative as notificações.</small>
    </div>
  </main>
}
