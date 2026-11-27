// Regras auxiliares de interface. A validacao definitiva deve ocorrer no PostgreSQL.
export const CLUB_PLANOS = Object.freeze({
 bronze: Object.freeze({preco:100, limite:4, dias:[1,2,3]}),
 prata: Object.freeze({preco:110, limite:4, dias:[1,2,3,4,5,6,7]}),
 ouro: Object.freeze({preco:145, limite:null, dias:[1,2,3,4,5,6,7]})
})
export const EQUIPES = Object.freeze({
 rafael: Object.freeze(['Rafael', 'Fabson']),
 danilo: Object.freeze(['Danilo','Caribé'])
})
export function diaISO(data) {
 if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new Error('Data inválida')
 const d=new Date(`${data}T12:00:00-03:00`)
 if(Number.isNaN(d.getTime())||d.toISOString().slice(0,10)!==data) throw new Error('Data inválida')
 return d.getUTCDay()===0?7:d.getUTCDay()
}
export function podeAgendarPlano({plano, data, usados=0, mensalidadePaga=false, ativo=false}) {
 const regra=CLUB_PLANOS[plano]
 if(!regra)return {ok:false,motivo:'Plano desconhecido'}
 if(!ativo)return {ok:false,motivo:'Assinatura inativa'}
 if(!mensalidadePaga)return {ok:false,motivo:'Mensalidade pendente'}
 if(!regra.dias.includes(diaISO(data)))return {ok:false,motivo:'Dia não permitido pelo plano'}
 if(regra.limite!==null&&usados>=regra.limite)return {ok:false,motivo:'Limite mensal atingido'}
 return {ok:true,motivo:'Permitido'}
}
