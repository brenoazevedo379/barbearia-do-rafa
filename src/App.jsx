import { diaISO } from './regrasClube'
import AdminLogin from './AdminLogin'
import ClubePlanos from './ClubePlanos'
import MembroClube from './MembroClube'
import { buscarDisponibilidade, dbHabilitado, consultarClube, hojeBahia } from './beta7Api'
import AdminPanel from './AdminPanel'
import PortalBarbeiros from './PortalBarbeiros' // BETA7_GESTAO_RAFA_20261210
import './beta7NovaGestao.css'
import { verificarAdmin, sairAdmin } from './adminAuth'
import { buscarBarbeiros, buscarServicos, buscarHorariosOcupados, criarAgendamento } from './agendaApi'
import { useEffect, useMemo, useState } from 'react'
import {
  CalendarDays,
  Check,
  ChevronLeft,
  Clock3,
  Scissors,
  ShieldCheck,
  UserRound,
  MessageCircle,
} from 'lucide-react'

const OPEN_MINUTES = 8 * 60
const CLOSE_MINUTES = 20 * 60
const SLOT_STEP = 15
// BETA7_FASE_TESTE_AGENDAMENTO_V1: clube oculto ate aprovacao do lancamento em 2027.
const PUBLIC_CLUB_ENABLED = false
const SHOP_WHATSAPP = import.meta.env.VITE_SHOP_WHATSAPP || '' // somente numero oficial; evite telefone ficticio

function money(value) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}

function formatDate(dateString) {
  if (!dateString) return ''
  return new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' }).format(
    new Date(`${dateString}T12:00:00`),
  )
}

function minutesToTime(total) {
  const h = Math.floor(total / 60).toString().padStart(2, '0')
  const m = (total % 60).toString().padStart(2, '0')
  return `${h}:${m}`
}

function timeToMinutes(time) {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

function overlaps(startA, durationA, startB, durationB) {
  const endA = startA + durationA
  const endB = startB + durationB
  return startA < endB && startB < endA
}

function todayISO() {
  const d = new Date()
  const offset = d.getTimezoneOffset()
  return new Date(d.getTime() - offset * 60_000).toISOString().slice(0, 10)
}

function SectionTitle({ eyebrow, title, subtitle }) {
  return (
    <div className="section-title">
      <span>{eyebrow}</span>
      <h2>{title}</h2>
      {subtitle && <p>{subtitle}</p>}
    </div>
  )
}

function StepBar({ step }) {
  const steps = ['Barbeiro', 'Serviço', 'Data e horário', 'Contato']
  return (
    <div className="step-bar" aria-label={`Etapa ${step} de 4`}>
      {steps.map((label, index) => (
        <div key={label} className={`step-dot ${index + 1 <= step ? 'active' : ''}`}>
          <span>{index + 1}</span>
          <small>{label}</small>
        </div>
      ))}
    </div>
  )
}

function App() {
  const [view, setView] = useState(() => new URLSearchParams(window.location.search).has('beta7_senha') ? 'admin' : 'home')
  const [forcarSenha, setForcarSenha] = useState(() => new URLSearchParams(window.location.search).has('beta7_senha'))
  const [modalidade,setModalidade]=useState('avulso')
  const [faixasDisponiveis,setFaixasDisponiveis]=useState([])
  const [saldo,setSaldo]=useState(null)
  const [adminAutorizado, setAdminAutorizado] = useState(false)
  const [authLoading, setAuthLoading] = useState(true)
  const [step, setStep] = useState(1)
  const [barberId, setBarberId] = useState('')
  const [serviceId, setServiceId] = useState('')
  const [date, setDate] = useState(hojeBahia())
  const [time, setTime] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [barbers, setBarbers] = useState([])
  const [services, setServices] = useState([])
  const [busy, setBusy] = useState([])
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState('')
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [slotsError, setSlotsError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  // BETA7_CONFIRM_DIAGNOSTICO_V4: sempre informar o que impede a reserva.
  const [bookingError, setBookingError] = useState('')

  const [lastBooking, setLastBooking] = useState(null)

  useEffect(() => {
    let ativo = true
    verificarAdmin().then(ok => { if (ativo) setAdminAutorizado(ok) })
      .catch(error => { console.error(error); if (ativo) setAdminAutorizado(false) })
      .finally(() => { if (ativo) setAuthLoading(false) })
    return () => { ativo = false }
  }, [])

  async function fazerLogout() {
    try { await sairAdmin() }
    catch (error) { console.error(error); window.alert('Não foi possível encerrar a sessão. Tente novamente.'); return }
    setAdminAutorizado(false)
    setView('home')
    setModalidade('avulso')
  }

  useEffect(() => {
    let cancelled = false
    Promise.all([buscarBarbeiros(), buscarServicos()]).then(([bs, ss]) => {
      if (cancelled) return
      setBarbers(bs.map(b => ({ id: b.id, name: b.nome,
        specialty: b.especialidade || '', initials: b.nome.slice(0, 2).toUpperCase() })))
      setServices(ss.map(s => ({ id: s.id, name: s.nome,
        price: Number(s.preco), duration: s.duracao_minutos,
        description: `${s.duracao_minutos} minutos`,clubeElegivel:!!s.clube_elegivel })))
    }).catch(error => {
      console.error(error)
      if (!cancelled) setCatalogError(`Falha ao consultar barbeiros e serviços: ${error.message || 'verifique o Supabase'}`)
    }).finally(() => { if (!cancelled) setCatalogLoading(false) })
    return () => { cancelled = true }
  }, [])

  // BETA7_CORRECAO_CONFIRMACAO_V1: contato avulso nao recarrega a agenda.
  const nomeConsultaClube = modalidade === 'clube' ? name : ''
  const whatsappConsultaClube = modalidade === 'clube' ? phone : ''
  useEffect(() => {
    if (!barberId || !date) return
    let cancelled = false
    setSlotsLoading(true)
    setSlotsError('')
    setBusy([])
    setTime('')
    Promise.all([buscarHorariosOcupados(barberId, date),buscarDisponibilidade(barberId,date),modalidade==='clube'?consultarClube(name,phone,date):Promise.resolve(null)]).then(([horarios,faixas,contagem]) => {
      if (!cancelled) {setBusy(horarios);setFaixasDisponiveis(faixas);setSaldo(contagem)}
    }).catch(error => {
      console.error(error)
      if (!cancelled) setSlotsError('Não foi possível consultar a agenda. Tente novamente.')
    }).finally(() => { if (!cancelled) setSlotsLoading(false) })
    return () => { cancelled = true }
  }, [barberId, date, modalidade, nomeConsultaClube, whatsappConsultaClube])

  const selectedBarber = barbers.find(b => b.id === barberId)
  const selectedService = services.find(s => s.id === serviceId)

  // A agenda existe independentemente da situação da mensalidade.
  // Só a confirmação da reserva depende de pagamento/limite do plano.
  const bloqueioClube = useMemo(() => {
    if (modalidade !== 'clube' || slotsLoading || slotsError) return ''
    if (!saldo?.encontrado || !saldo?.plano) return 'Assinatura não localizada. Confira nome e WhatsApp.'
    if (!saldo.ativo) return 'Assinatura inativa. Entre em contato com a barbearia.'
    if (!saldo.dias_semana?.includes(diaISO(date))) {
      return String(saldo.plano).toLowerCase() === 'bronze'
        ? 'PLANO BRONZE: AGENDAMENTOS SOMENTE SEGUNDA, TERÇA E QUARTA-FEIRA.'
        : 'O SEU PLANO NÃO PERMITE AGENDAMENTOS NESTE DIA.'
    }
    if (saldo.limite !== null && saldo.limite !== undefined && Number(saldo.usados) >= Number(saldo.limite))
      return 'LIMITE DE CORTES DO MÊS ATINGIDO.'
    if (!saldo.pago) return 'MENSALIDADE PENDENTE: HORÁRIOS DISPONÍVEIS APENAS PARA CONSULTA. A RESERVA SERÁ LIBERADA APÓS A CONFIRMAÇÃO DO PAGAMENTO.'
    return ''
  }, [modalidade, saldo, date, slotsLoading, slotsError])
  const diaPermitidoClube = modalidade !== 'clube' || (!!saldo?.ativo && !!saldo?.dias_semana?.includes(diaISO(date)) && (saldo.limite === null || saldo.limite === undefined || Number(saldo.usados) < Number(saldo.limite)))

  const availableSlots = useMemo(() => {
    if (!selectedBarber || !selectedService || slotsLoading || slotsError) return []
    const slots = []
    for (let start = OPEN_MINUTES; start + selectedService.duration <= CLOSE_MINUTES; start += SLOT_STEP) {
      const proposed = new Date(`${date}T${minutesToTime(start)}:00-03:00`)
      const end = new Date(proposed.getTime() + selectedService.duration * 60_000)
      if (proposed <= new Date()) continue
      const hora=minutesToTime(start)
      const limite=minutesToTime(start+selectedService.duration)
      if (dbHabilitado && !faixasDisponiveis.some(f=>hora>=String(f.hora_inicio).slice(0,5)&&limite<=String(f.hora_fim).slice(0,5))) continue
      if (modalidade==='clube') {
        // Mensalidade pendente não esconde a agenda: apenas bloqueia a reserva.
        if (!diaPermitidoClube || !selectedService?.clubeElegivel) continue
      }
      if (!busy.some(a => proposed < new Date(a.fim) && end > new Date(a.inicio))) {
        slots.push(minutesToTime(start))
      }
    }
    return slots
  }, [selectedBarber, selectedService, busy, date, slotsLoading, slotsError, faixasDisponiveis, modalidade, saldo, diaPermitidoClube])

  const slotGroups = useMemo(() => ({
    Manhã: availableSlots.filter((slot) => timeToMinutes(slot) < 12 * 60),
    Tarde: availableSlots.filter((slot) => {
      const m = timeToMinutes(slot)
      return m >= 12 * 60 && m < 18 * 60
    }),
    Noite: availableSlots.filter((slot) => timeToMinutes(slot) >= 18 * 60),
  }), [availableSlots])

  function resetFlow() {
    setStep(1)
    setBarberId('')
    setServiceId('')
    setDate(hojeBahia())
    setTime('')
    setName('')
    setPhone('')
    setLastBooking(null)
    setView('home')
    setModalidade('avulso')
  }

  async function confirmBooking(e) {
    e.preventDefault()
    const digits = phone.replace(/\D/g, '')
    if (submitting) return
    setBookingError('')
    if (name.trim().length < 2) {
      setBookingError('Informe seu nome para confirmar a reserva.')
      return
    }
    if (!/^(?:\d{10,11}|55\d{10,11})$/.test(digits)) {
      setBookingError('Informe seu WhatsApp com DDD (10 ou 11 digitos).')
      return
    }
    if (!selectedBarber || !selectedService || !date || !time) {
      setBookingError('O horario escolhido nao esta mais selecionado. Volte e escolha um horario.')
      return
    }
    if (slotsLoading) {
      setBookingError('A agenda ainda esta sendo consultada. Tente confirmar novamente depois de carregar.')
      return
    }
    if (slotsError) {
      setBookingError('Nao foi possivel consultar a agenda: ' + slotsError)
      return
    }
    setSubmitting(true)
    try {
      // O banco calcula a duração e rejeita conflitos concorrentes.
      const inicio = new Date(`${date}T${time}:00-03:00`).toISOString()
      const id = await criarAgendamento({
        barbeiroId: barberId, servicoId: serviceId, clienteNome: name.trim(),
        clienteWhatsapp: digits, inicio, usarClube:modalidade==='clube'
      })
      setLastBooking({
        id, barberId, barberName: selectedBarber.name,
        serviceId, serviceName: selectedService.name,
        price: selectedService.price, duration: selectedService.duration,
        date, time, clientName: name.trim(), phone: digits, modalidade,
      })
      setView('success')
    } catch (error) {
      console.error(error)
      setBookingError('Nao foi possivel salvar a reserva: ' + (error?.message || 'falha de comunicacao com o servidor.'))
      setTime('')
      setStep(3)
      setSlotsLoading(true)
      try {
        setBusy(await buscarHorariosOcupados(barberId, date))
        setSlotsError('')
      } catch {
        setSlotsError('Não foi possível atualizar a agenda. Recarregue o site.')
      } finally {
        setSlotsLoading(false)
      }
    } finally {
      setSubmitting(false)
    }
  }

  function whatsappLink(booking) {
    const message = [
      'Olá! Acabei de fazer um agendamento pelo site da BETA 7 BARBER.',
      '',
      `Cliente: ${booking.clientName}`,
      `Barbeiro: ${booking.barberName}`,
      `Serviço: ${booking.serviceName}`,
      `Data: ${formatDate(booking.date)}`,
      `Horário: ${booking.time}`,
      booking.modalidade === 'clube' ? 'Valor do corte: incluído na assinatura (sem cobrança adicional)' : `Valor: ${money(booking.price)}`,
    ].join('\n')
    return `https://wa.me/${SHOP_WHATSAPP}?text=${encodeURIComponent(message)}`
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={resetFlow} aria-label="Ir para início">
          <span className="brand-icon"><Scissors size={20} /></span>
          <span><strong>BETA 7 BARBER</strong><small>Agendamento online</small></span>
        </button>
        <div className="header-actions"><button className="admin-link" onClick={() => setView(view === 'barbeiros' ? 'home' : 'barbeiros')}>{view === 'barbeiros' ? 'Início' : 'Barbeiros'}</button>{PUBLIC_CLUB_ENABLED && <button className="admin-link" onClick={() => setView(view === 'clube' ? 'home' : 'clube')}>{view === 'clube' ? 'Início' : 'Clube'}</button>}<button className="admin-link" onClick={() => setView(view === 'admin' ? 'home' : 'admin')}>{view === 'admin' ? 'Início' : 'Painel'}</button></div>
      </header>

      {PUBLIC_CLUB_ENABLED && view === 'clube' && <ClubePlanos onAgendar={()=>{setModalidade('avulso');setView('booking')}}/>}
      {!PUBLIC_CLUB_ENABLED && view === 'home' && (
        <section className="beta7-home">
          <div className="beta7-home-title">
            <span className="pill">BETA 7 BARBER</span>
            <h1>Seu próximo corte <em>começa aqui.</em></h1>
            <p>Agende seu horário de maneira rápida e prática.</p>
          </div>
          <div className="beta7-home-grid" style={{gridTemplateColumns:'minmax(0, 1fr)',maxWidth:760,margin:'0 auto'}}>
            <article className="card beta7-choice">
              <h2>Agendamento online</h2>
              <p>Escolha profissional, serviço, data e horário. Atendimento conforme a disponibilidade de cada barbeiro.</p>
              <button className="primary" onClick={() => { setModalidade('avulso'); setStep(1); setView('booking') }}>
                Escolher meu horário
              </button>
            </article>
          </div>
          <p className="finance-note" style={{textAlign:'center',marginTop:18}}>Selecione um profissional para conferir os horários disponíveis.</p>
        </section>
      )}
      {PUBLIC_CLUB_ENABLED && view === 'home' && <section className="beta7-home">
        <div className="beta7-home-title"><span className="pill">BETA 7 BARBER</span><h1>Seu estilo começa <em>aqui.</em></h1><p>Escolha como deseja reservar seu próximo horário.</p></div>
        {!dbHabilitado && <p className="club-notice" role="status">Versão de teste: as novas tabelas de assinaturas e as agendas dos quatro profissionais ainda não estão ativadas no banco. O botão do Clube permanece protegido para evitar reservas sem validação.</p>}
        <div className="beta7-home-grid">
          <article className="card beta7-choice"><h2>Sou do Clube BETA 7</h2><p>Já sou assinante Bronze, Prata ou Ouro e quero utilizar meus benefícios.</p><button className="primary" disabled={!dbHabilitado} onClick={()=>setView('membro')}>{dbHabilitado?'Já sou assinante':'Aguardando ativação segura do Clube'}</button></article>
          <article className="card beta7-choice"><h2>Agendamento avulso</h2><p>Escolha profissional, serviço, data e horário para pagar normalmente.</p><button className="primary" onClick={()=>{setModalidade('avulso');setView('booking')}}>Agendar avulso</button></article>
        </div>
        <article className="card beta7-join"><div><h2>Conheça o Clube</h2><p>Bronze R$ 100 · Prata R$ 110 · Ouro R$ 145 por mês.</p></div><button className="admin-link" onClick={()=>setView('clube')}>Ver os três planos</button></article>
        <img className="beta7-promo" src="/clube-beta7.jpg" alt="Tabela oficial do Clube BETA 7, com planos Bronze, Prata e Ouro" loading="lazy" />
      </section>}
      {PUBLIC_CLUB_ENABLED && view === 'membro' && <MembroClube onVoltar={()=>setView('home')} onAgendar={d=>{setModalidade('clube');setName(d.nome);setPhone(d.whatsapp);setView('booking')}}/>}
      {view === 'booking' && (
        <>
          <section className="hero">
            <div>
              <span className="pill"><ShieldCheck size={15} /> rápido, simples e sem ligação</span>
              <h1>Seu horário.<br/><em>Seu estilo.</em></h1>
              <p>Escolha o profissional, o serviço e o melhor horário em poucos toques.</p>
            </div>
            <div className="hero-mark">7</div>
          </section>

          <StepBar step={step} />
          {bookingError && <p role="alert" style={{maxWidth:720,margin:'12px auto',padding:'12px 16px',background:'#38211f',color:'#ffccc6',border:'1px solid #a35346',borderRadius:8,fontWeight:650}}>{bookingError}</p>}

          <section className="card main-card">
            {step === 1 && (
              <>
                <SectionTitle eyebrow="01 / PROFISSIONAL" title="Com quem você quer cortar?" subtitle="Toque em um barbeiro para continuar." />
                {catalogLoading && <p className="empty">Carregando profissionais...</p>}
                {catalogError && <p role="alert" className="empty">{catalogError}</p>}
                <div className="barber-grid">
                  {barbers.map((barber) => (
                    <button key={barber.id} className={`barber-card ${barberId === barber.id ? 'selected' : ''}`} onClick={() => { setBarberId(barber.id); setTime('') }}>
                      <div className="avatar">{barber.initials}</div>
                      <div><strong>{barber.name}</strong><span>{barber.specialty}</span></div>
                      <span className="check"><Check size={16}/></span>
                    </button>
                  ))}
                </div>
                <button className="primary" disabled={!barberId || !!catalogError || catalogLoading} onClick={() => setStep(2)}>Continuar</button>
              </>
            )}

            {step === 2 && (
              <>
                <button className="back" onClick={() => setStep(1)}><ChevronLeft size={18}/> Voltar</button>
                <SectionTitle eyebrow="02 / SERVIÇO" title="O que vamos fazer hoje?" subtitle={`Agenda de ${selectedBarber?.name}.`} />
                {catalogLoading && <p className="empty">Carregando serviços...</p>}
                {catalogError && <p role="alert" className="empty">{catalogError}</p>}
                <div className="service-list">
                  {services.filter(service=>modalidade!=='clube'||service.clubeElegivel).map((service) => (
                    <button key={service.id} className={`service-card ${serviceId === service.id ? 'selected' : ''}`} onClick={() => { setServiceId(service.id); setTime('') }}>
                      <div className="service-main"><strong>{service.name}</strong><span>{service.description}</span></div>
                      <div className="service-meta"><b>{modalidade==='clube'?'Incluído no Clube':money(service.price)}</b><small><Clock3 size={14}/>{service.duration} min</small></div>
                    </button>
                  ))}
                </div>
                <button className="primary" disabled={!serviceId || !!catalogError || catalogLoading} onClick={() => setStep(3)}>Escolher data e horário</button>
              </>
            )}

            {step === 3 && (
              <>
                <button className="back" onClick={() => setStep(2)}><ChevronLeft size={18}/> Voltar</button>
                <SectionTitle eyebrow="03 / AGENDA" title="Quando fica melhor para você?" subtitle={`${selectedService?.name} · ${selectedService?.duration} min com ${selectedBarber?.name}`} />
                {modalidade==='clube'&&<p className="beta7-ok">{saldo ? `Plano ${String(saldo.plano||'').toUpperCase()} · ${saldo.limite===null?'Cortes ilimitados':`${saldo.usados} de ${saldo.limite} cortes reservados no mês`} · ${saldo.pago?'Mensalidade confirmada':'Mensalidade pendente'}` : 'Não há assinatura ativa nessa data.'}</p>}
                <label className="date-field"><CalendarDays size={18}/><span>Data</span><input type="date" min={hojeBahia()} value={date} onChange={(e) => { setDate(e.target.value); setTime('') }}/></label>
                {bloqueioClube && <div className="beta7-agenda-alert" role="alert"><strong>{bloqueioClube}</strong>{!saldo?.pago && saldo?.encontrado && !bloqueioClube.includes('MENSALIDADE') && <span>Mensalidade ainda não confirmada.</span>}</div>}
                {slotsLoading && <p className="empty">Consultando horários...</p>}
                {slotsError && <p role="alert" className="empty">{slotsError}</p>}
                {!slotsLoading && !slotsError && diaPermitidoClube && faixasDisponiveis.length === 0 && <p className="beta7-no-schedule" role="status">Este profissional estÃ¡ indisponÃ­vel na data selecionada. Por favor, escolha outra data ou profissional.</p>}
                {diaPermitidoClube && <div className="slot-sections">
                  {Object.entries(slotGroups).map(([label, slots]) => (
                    <div key={label} className="slot-group">
                      <h3>{label}</h3>
                      {slots.length ? <div className="slot-grid">{slots.map((slot) => <button key={slot} onClick={() => setTime(slot)} className={time === slot ? 'selected' : ''}>{slot}</button>)}</div> : <p className="empty">{faixasDisponiveis.length ? 'Nenhum horário disponível neste período.' : 'Sem turnos abertos neste período.'}</p>}
                    </div>
                  ))}
                </div>}
                <button className="primary" disabled={!time || slotsLoading || !!slotsError || !!bloqueioClube} onClick={() => setStep(4)}>Continuar com {time || 'horário'}</button>
              </>
            )}

            {step === 4 && (
              <>
                <button className="back" onClick={() => setStep(3)}><ChevronLeft size={18}/> Voltar</button>
                <SectionTitle eyebrow="04 / CONTATO" title="Só falta seus dados" subtitle="Usaremos seu WhatsApp apenas para identificar e confirmar o horário." />
                <div className="mini-summary">
                  <div><UserRound size={18}/><span>{selectedBarber?.name}</span></div>
                  <div><Scissors size={18}/><span>{selectedService?.name}</span></div>
                  <div><CalendarDays size={18}/><span>{formatDate(date)} · {time}</span></div>
                </div>
                <form noValidate onSubmit={confirmBooking} className="form">
                  <label>Nome<input readOnly={modalidade==='clube'} value={name} onChange={(e) => setName(e.target.value)} placeholder="Seu nome" required /></label>
                  <label>WhatsApp<input readOnly={modalidade==='clube'} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(71) 99999-9999" inputMode="tel" required /></label>
                  <button className="primary" type="submit" disabled={submitting}>{submitting ? "Confirmando..." : "Confirmar agendamento"}</button>
                </form>
              </>
            )}
          </section>
        </>
      )}

      {view === 'success' && lastBooking && (
        <section className="card success-card">
          <div className="success-icon"><Check size={34}/></div>
          <span className="success-label">AGENDAMENTO CONFIRMADO</span>
          <h2>Tá marcado, {lastBooking.clientName.split(' ')[0]}!</h2>
          <p>Seu horário foi salvo na agenda da barbearia.</p>
          <div className="receipt">
            <div><span>Profissional</span><strong>{lastBooking.barberName}</strong></div>
            <div><span>Serviço</span><strong>{lastBooking.serviceName}</strong></div>
            <div><span>Data</span><strong>{formatDate(lastBooking.date)}</strong></div>
            <div><span>Horário</span><strong>{lastBooking.time}</strong></div>
            <div><span>Duração</span><strong>{lastBooking.duration} min</strong></div>
            <div><span>Valor</span><strong>{lastBooking.modalidade==='clube'?'Incluído na assinatura':money(lastBooking.price)}</strong></div>
          </div>
          {SHOP_WHATSAPP && <a className="whatsapp" href={whatsappLink(lastBooking)} target="_blank" rel="noreferrer"><MessageCircle size={19}/> Confirmar no WhatsApp</a>}
          <button className="ghost" onClick={resetFlow}>Fazer outro agendamento</button>
        </section>
      )}

      {view === 'barbeiros' && <PortalBarbeiros barbers={barbers} />}
      {view === 'admin' && (
        forcarSenha ? <AdminLogin forceNewPassword onAuthenticated={() => { setForcarSenha(false); setAdminAutorizado(true) }} /> :
        authLoading ? <section className="card main-card"><p>Verificando acesso...</p></section> :
        adminAutorizado ? <AdminPanel barbers={barbers} onLogout={fazerLogout} /> :
        <AdminLogin onAuthenticated={() => setAdminAutorizado(true)} />
      )}
      <footer>BETA 7 BARBER · atendimento com hora marcada</footer>
    </main>
  )
}

export default App

