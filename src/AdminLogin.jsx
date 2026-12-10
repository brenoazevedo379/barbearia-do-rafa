import { useEffect, useState } from 'react'
import { entrarAdmin, verificarAdmin, sairAdmin } from './adminAuth'
import { supabase } from './supabase'

// A tela de recuperação serve apenas para contas já convidadas/autorizadas.
// Ela nunca cadastra administradores nem concede acesso a uma equipe.
export default function AdminLogin({ onAuthenticated, forceNewPassword = false }) {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [senhaNova, setSenhaNova] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [modo, setModo] = useState(forceNewPassword ? 'definir' : 'entrar')
  const [sessaoRecuperacao, setSessaoRecuperacao] = useState(false)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')

  useEffect(() => {
    if (!forceNewPassword) return undefined
    let ativo = true
    supabase.auth.getSession().then(({ data, error }) => {
      if (ativo && !error && data?.session) setSessaoRecuperacao(true)
    }).catch(() => {})
    const { data: { subscription } } = supabase.auth.onAuthStateChange((evento, sessao) => {
      if (ativo && sessao && (evento === 'PASSWORD_RECOVERY' || forceNewPassword)) {
        setSessaoRecuperacao(true)
        setModo('definir')
      }
    })
    return () => { ativo = false; subscription.unsubscribe() }
  }, [forceNewPassword])

  async function fazerLogin(evento) {
    evento.preventDefault()
    if (carregando) return
    setCarregando(true); setErro(''); setAviso('')
    try {
      await entrarAdmin(email.trim(), senha)
      const autorizado = await verificarAdmin()
      if (!autorizado) {
        await sairAdmin()
        setErro('Esta conta ainda não tem acesso administrativo. Confirme o convite ou procure o responsável.')
        return
      }
      onAuthenticated()
    } catch (error) {
      setErro('Não foi possível entrar. Confira seu e-mail, senha e convite.')
      console.error(error)
    } finally { setCarregando(false) }
  }

  async function solicitarSenha(evento) {
    evento.preventDefault()
    if (carregando) return
    setCarregando(true); setErro(''); setAviso('')
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: `${window.location.origin}/?beta7_senha=1`,
      })
      if (error) throw error
      setAviso('Se este e-mail está cadastrado, receberá um link para definir a senha. Verifique também o spam.')
    } catch (error) {
      console.error(error)
      setErro('Não conseguimos enviar o e-mail agora. Confira o endereço e tente novamente.')
    } finally { setCarregando(false) }
  }

  async function definirSenha(evento) {
    evento.preventDefault()
    if (carregando) return
    setErro(''); setAviso('')
    if (!sessaoRecuperacao) {
      setErro('O link de acesso expirou ou ainda não foi confirmado. Solicite outro e-mail.')
      return
    }
    if (senhaNova.length < 12) { setErro('Escolha uma senha com pelo menos 12 caracteres.'); return }
    if (senhaNova !== confirmacao) { setErro('As duas senhas precisam ser iguais.'); return }
    setCarregando(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: senhaNova })
      if (error) throw error
      setSenhaNova(''); setConfirmacao('')
      const autorizado = await verificarAdmin()
      if (!autorizado) {
        await sairAdmin()
        setErro('Senha definida, mas o acesso administrativo ainda não foi liberado. Confirme o convite ou contate o responsável.')
        setModo('entrar')
        return
      }
      window.history.replaceState({}, '', window.location.pathname)
      onAuthenticated()
    } catch (error) {
      console.error(error)
      setErro('Não foi possível salvar a senha. Solicite outro link e tente novamente.')
    } finally { setCarregando(false) }
  }

  return (
    <section className="card main-card">
      <div className="section-title">
        <span>ACESSO RESTRITO</span>
        <h2>{modo === 'definir' ? 'Definir minha senha' : modo === 'solicitar' ? 'Primeiro acesso / recuperar senha' : 'Painel administrativo'}</h2>
        <p>{modo === 'definir' ? 'Crie uma senha pessoal para sua conta.' : modo === 'solicitar' ? 'Use o e-mail convidado para receber um link seguro.' : 'Entre com sua conta autorizada.'}</p>
      </div>

      {modo === 'entrar' && <form onSubmit={fazerLogin} className="form">
        <label>E-mail<input type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} placeholder="Seu e-mail" /></label>
        <label>Senha<input type="password" required autoComplete="current-password" value={senha} onChange={e => setSenha(e.target.value)} placeholder="Sua senha" /></label>
        {erro && <p role="alert">{erro}</p>}
        <button className="primary" type="submit" disabled={carregando}>{carregando ? 'Entrando...' : 'Entrar no painel'}</button>
        <button type="button" className="ghost" onClick={() => { setModo('solicitar'); setErro(''); setAviso('') }}>Primeiro acesso ou esqueci minha senha</button>
      </form>}

      {modo === 'solicitar' && <form onSubmit={solicitarSenha} className="form">
        <label>E-mail do convite<input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="voce@exemplo.com" /></label>
        {erro && <p role="alert">{erro}</p>}
        {aviso && <p role="status">{aviso}</p>}
        <button className="primary" type="submit" disabled={carregando}>{carregando ? 'Enviando...' : 'Enviar link para criar senha'}</button>
        <button className="ghost" type="button" onClick={() => { setModo('entrar'); setErro(''); setAviso('') }}>Voltar ao login</button>
      </form>}

      {modo === 'definir' && <form onSubmit={definirSenha} className="form">
        {!sessaoRecuperacao && <p role="status">Validando o link recebido por e-mail...</p>}
        <label>Nova senha<input type="password" required minLength={12} autoComplete="new-password" value={senhaNova} onChange={e => setSenhaNova(e.target.value)} placeholder="Pelo menos 12 caracteres" disabled={!sessaoRecuperacao} /></label>
        <label>Confirmar nova senha<input type="password" required minLength={12} autoComplete="new-password" value={confirmacao} onChange={e => setConfirmacao(e.target.value)} placeholder="Repita a senha" disabled={!sessaoRecuperacao} /></label>
        {erro && <p role="alert">{erro}</p>}
        <button className="primary" type="submit" disabled={carregando || !sessaoRecuperacao}>{carregando ? 'Salvando...' : 'Salvar senha e entrar'}</button>
        {!sessaoRecuperacao && <button className="ghost" type="button" onClick={() => { setModo('solicitar'); setErro('') }}>Solicitar outro link</button>}
      </form>}
    </section>
  )
}
