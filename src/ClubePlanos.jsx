import { Crown, CalendarDays, Scissors, Sparkles, Info } from 'lucide-react'

const planos = [
  { id: 'bronze', nome: 'BRONZE', preco: 100, cor: 'bronze', cortes: '4 cortes por mês', dias: 'Segunda a quarta-feira', beneficio: 'Para quem organiza a semana com antecedência.' },
  { id: 'prata', nome: 'PRATA', preco: 110, cor: 'prata', cortes: '4 cortes por mês', dias: 'Qualquer dia da semana', beneficio: 'Mais liberdade para escolher seu dia.' },
  { id: 'ouro', nome: 'OURO', preco: 145, cor: 'ouro', cortes: 'Cortes ilimitados', dias: 'Qualquer dia da semana', beneficio: 'Descontos em produtos e serviços extras (condições a confirmar).' },
]
export default function ClubePlanos({onAgendar}) {
 return <section className="club-wrap">
   <div className="club-head"><span>CLUBE DE ASSINATURAS</span><h1>CLUBE <em>BETA 7</em></h1><p>Seu estilo em dia, do seu jeito.</p></div>
   <div className="club-grid">{planos.map(plano=><article className={`club-card ${plano.cor}`} key={plano.id}>
     <div className="club-symbol">{plano.id==='ouro'?<Crown size={28}/>:<Scissors size={25}/>}</div>
     <span className="club-name">PLANO {plano.nome}</span>
     <div className="club-price"><small>R$</small><strong>{plano.preco}</strong><span>/mês</span></div>
     <div className="club-features"><p><Scissors size={16}/>{plano.cortes}</p><p><CalendarDays size={16}/>{plano.dias}</p>{plano.id==='ouro'&&<p><Sparkles size={16}/>Benefícios exclusivos</p>}</div>
     <p className="club-description">{plano.beneficio}</p>
   </article>)}</div>
   <div className="club-notice"><Info size={18}/><p><strong>Em breve:</strong> a contratação e o controle automático das assinaturas estão em preparação. Os preços acima são informativos; agendamentos nesta versão continuam avulsos. Solicite as condições à barbearia.</p></div>
   <button className="primary" onClick={onAgendar}>Fazer agendamento avulso</button>
 </section>
}
