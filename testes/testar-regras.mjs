import assert from 'node:assert/strict'
import {CLUB_PLANOS,EQUIPES,diaISO,podeAgendarPlano} from '../src/regrasClube.js'
const ok=(plano,data,usados=0)=>podeAgendarPlano({plano,data,usados,mensalidadePaga:true,ativo:true}).ok
assert.equal(diaISO('2026-11-30'),1) // segunda
assert.equal(diaISO('2026-12-03'),4) // quinta
assert.equal(ok('bronze','2026-11-30',3),true)
assert.equal(ok('bronze','2026-12-03',0),false)
assert.equal(ok('bronze','2026-11-30',4),false)
assert.equal(ok('prata','2026-12-03',3),true)
assert.equal(ok('prata','2026-12-03',4),false)
assert.equal(ok('ouro','2026-12-03',200),true)
assert.equal(podeAgendarPlano({plano:'ouro',data:'2026-12-03',ativo:true,mensalidadePaga:false}).ok,false)
assert.deepEqual(EQUIPES.rafael,['Rafael','Fabson'])
assert.deepEqual(EQUIPES.danilo,['Danilo','Caribé'])
assert.equal(CLUB_PLANOS.bronze.preco,100)
assert.equal(CLUB_PLANOS.prata.preco,110)
assert.equal(CLUB_PLANOS.ouro.preco,145)
console.log('OK: 12 testes de regras e equipes passaram (somente logica local).')
