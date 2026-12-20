import test from 'node:test';
import assert from 'node:assert/strict';
import {createGoogleVerifier,recognizable} from './online-verification.mjs';
function fixture(word,category,accepted=true,{citations=true,called=true}={}){
 return {candidates:[{content:{parts:[{text:'VERDETTO: '+JSON.stringify({accepted,word,explanation:accepted?'Categoria confermata':'Categoria non confermata'})}]},groundingMetadata:called?{groundingChunks:citations?[{[category===2?'maps':'web']:{uri:category===2?'https://www.google.com/maps?cid=1':'https://example.org/fonte',title:'Fonte verificata'}}]:[]}:undefined}]};
}
test('strumento corretto per le quattro categorie, credenziale solo in header server',async()=>{
 for(const c of [0,1,2,3]){
  let body;const verify=createGoogleVerifier({apiKey:'test-only',fetcher:async(url,options)=>{assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent');assert.equal(options.headers['x-goog-api-key'],'test-only');body=JSON.parse(options.body);return {ok:true,json:async()=>fixture(['Norberto','Metro','Damasco','Tasso'][c],c)}}});
  const result=await verify(['Norberto','Metro','Damasco','Tasso'][c],c);assert.equal(result.accepted,true);assert.ok(body.tools[0][c===2?'google_maps':'google_search']);assert.equal(body.generationConfig.maxOutputTokens,768);assert.equal(JSON.stringify(result).includes('test-only'),false);
 }
});
test('risposte senza citazioni o senza ricerca reale non assegnano punti',async()=>{
 for(const options of [{citations:false},{called:false}]){
  const verify=createGoogleVerifier({apiKey:'test-only',fetcher:async()=>({ok:true,json:async()=>fixture('Metro',1,true,options)})});assert.equal((await verify('Metro',1)).accepted,null);
 }
});
test('correzioni riconoscibili, soglia 2/3 e lettere originali',async()=>{
 for(const [original,corrected,valid] of [['Mila','Milano',true],['Mil','Milano',false],['Luigini','Luigino',true],['Verona','Verina',true],['Palla','Pattumiera',false],['Iva','Iva',true]])assert.equal(recognizable(original,corrected),valid);
 const verify=createGoogleVerifier({apiKey:'test-only',fetcher:async()=>({ok:true,json:async()=>fixture('Milano',2)})});
 assert.equal((await verify('Mila',2)).word,'Milano');assert.equal((await verify('Mila',2)).corrected,true);assert.equal((await verify('Mil',2)).accepted,null);
});
test('chiave assente, errore di rete o quota: dubbio, mai rifiuto automatico',async()=>{
 const missing=createGoogleVerifier({apiKey:'',fetcher:()=>{throw Error('Non deve essere chiamato')}});assert.equal((await missing('Tasso',3)).configurationRequired,true);
 for(const fetcher of [async()=>({ok:false}),async()=>{throw Error('rete')},async()=>({ok:true,json:async()=>({})})])assert.equal((await createGoogleVerifier({apiKey:'test-only',fetcher})('Tasso',3)).accepted,null);
});
test('contestazione richiede riscontri nuovi, Google può rifiutare unità di misura',async()=>{
 let requests=0;const verify=createGoogleVerifier({apiKey:'test-only',fetcher:async()=>{requests++;return {ok:true,json:async()=>fixture('Nanometro',1,false)}}});
 assert.equal((await verify('Nanometro',1)).accepted,false);await verify('Nanometro',1,{fresh:true});assert.equal(requests,2);
});

test('modalità gratuita: nessun modello a pagamento o fallback e massimo 450 richieste al giorno',async()=>{
 let calls=0;const fetcher=async()=>{calls++;return {ok:true,json:async()=>fixture('Tasso',3)}};
 const paid=createGoogleVerifier({apiKey:'test-only',model:'gemini-helium',fetcher});assert.equal((await paid('Tasso',3)).accepted,null);assert.equal(calls,0);
 const free=createGoogleVerifier({apiKey:'test-only',fetcher});for(let i=0;i<450;i++)await free('Tasso',3,{fresh:true});assert.equal(calls,450);assert.equal((await free('Tasso',3,{fresh:true})).accepted,null);assert.equal(calls,450);
});
test('quota Google esaurita: pausa delle chiamate e risposta dubbia senza punti inventati',async()=>{
 let calls=0;const verify=createGoogleVerifier({apiKey:'test-only',fetcher:async()=>{calls++;return {ok:false,status:429}}});
 const result=await verify('Tasso',3);assert.equal(result.accepted,null);assert.match(result.summary,/gratuita/);await verify('Metro',1);assert.equal(calls,1);
});
