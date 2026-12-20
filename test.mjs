import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { createGameServer } from './server.mjs';
import { alphabet,categories,dictionary,normalize,interpret,incompletePrefix,letterPoints,dictionaryInfo } from './dictionary.mjs';
import {verifyContestedWord,researchLinks} from './deep-verification.mjs';
async function setup(t,options={}){
 const game=createGameServer({verifyOnline:null,roundMs:120,botDelayMs:100000,timerStartDelayMs:10,revealDelayMs:20,...options});
 game.server.listen(0,'127.0.0.1');await once(game.server,'listening');const url='ws://127.0.0.1:'+game.server.address().port;t.after(()=>game.close());
 async function client(){const ws=new WebSocket(url),queue=[];let notify=null;ws.on('message',d=>{queue.push(JSON.parse(d));notify?.()});await once(ws,'open');return{ws,send:m=>ws.send(JSON.stringify(m)),wait:async predicate=>{const end=Date.now()+4000;while(Date.now()<end){const i=queue.findIndex(predicate);if(i>=0){const value=queue[i];queue.splice(0,i+1);return value}await new Promise(resolve=>{const timer=setTimeout(()=>{notify=null;resolve()},50);notify=()=>{clearTimeout(timer);notify=null;resolve()}})}throw Error('Messaggio atteso mancante: '+JSON.stringify(queue))}}}
 return{game,url,client};
}
const phase=value=>m=>m.type==='state'&&m.phase===value;
const create=(a,overrides={})=>a.send({type:'create',name:'Paolo',humans:2,bots:1,rounds:2,seconds:60,...overrides});
const wordsFor=letter=>dictionary[letter].map(list=>list[0]);
async function finishAndStart(a,words){a.send({type:'answers',answers:words});await a.wait(m=>m.type==='saved');a.send({type:'finish'});const done=await a.wait(m=>phase('playing')(m)&&m.finisher?.id===m.me);assert.equal(done.deadline,0);a.send({type:'startTimer'});return a.wait(m=>phase('playing')(m)&&m.deadline>0)}
async function joinTwo(t,options={},config={}){const env=await setup(t,options),a=await env.client(),b=await env.client();create(a,config);const session=await a.wait(m=>m.type==='session');await a.wait(phase('lobby'));b.send({type:'join',name:'Giulia',code:session.code});await b.wait(phase('lobby'));return{...env,a,b,session}}
test('alfabeto italiano esatto e categorie coerenti',()=>{assert.deepEqual(alphabet,'A B C D E F G H I L M N O P Q R S T U V Z'.split(' '));assert.deepEqual(Object.keys(dictionary),alphabet);assert.equal(categories.length,4);for(const l of alphabet)for(const list of dictionary[l])for(const w of list)assert.ok(normalize(w).startsWith(l),w)});
test('errori riconoscibili e Luigini vengono corretti senza rifiutare la parola',()=>{for(const[l,c,input,word]of[['L',0,'Luigini','Luigino'],['M',2,'Mlan','Milano'],['G',3,'gato','Gatto'],['M',2,'Milnao','Milano'],['M',2,'Milqno','Milano']])assert.deepEqual(interpret(l,c,input),{word,corrected:true});assert.equal(interpret('P',0,'Paol'),null);assert.equal(interpret('G',3,'Gabbianozz'),null)});
test('parole troncate valide da 2/3 in su, punti sulle lettere scritte',()=>{for(const[l,c,input,word,points]of[['M',2,'Mila','Milano',4],['M',2,'Milan','Milano',5],['C',1,'Croiss','Croissant',6]]){assert.deepEqual(interpret(l,c,input),{word,corrected:true,completion:true});assert.equal(letterPoints(input),points)}assert.equal(interpret('M',2,'Mil'),null);assert.ok(incompletePrefix('M',2,'Mil'));assert.equal(interpret('M',2,'Mi'),null)});
test('nomi brevi, prestiti, accenti e punteggiatura',()=>{for(const[l,c,w]of[['I',0,'Iva'],['H',1,'Hotel'],['C',1,'Croissant'],['C',1,'Cornetto'],['B',1,'Brioche'],['L',1,'Lima'],['L',2,'Lima']])assert.deepEqual(interpret(l,c,w),{word:w,corrected:false});for(const[w,n]of[['Iva',3],['Milano',6],['Brioche',7],['Hard disk',8],['T-shirt',6],['Crêpe',5]])assert.equal(letterPoints(w),n)});
test('due umani e un computer: segretezza fino al timer, due turni, classifica e rivincita',async t=>{const{a,b}=await joinTwo(t);a.send({type:'start'});let playing=await a.wait(phase('playing'));assert.equal(playing.deadline,0);assert.ok(playing.players.every(p=>!('answers'in p)&&!('points'in p)));const words=wordsFor(playing.letter);b.send({type:'answers',answers:words});await b.wait(m=>m.type==='saved');await finishAndStart(a,words);const review=await a.wait(phase('review'));for(const p of review.players.filter(p=>!p.bot))assert.deepEqual(p.points,words.map(letterPoints));a.send({type:'next'});playing=await a.wait(m=>phase('playing')(m)&&m.round===2);assert.notEqual(playing.letter,review.letter);await finishAndStart(b,wordsFor(playing.letter));await a.wait(phase('review'));a.send({type:'next'});const result=await a.wait(phase('finished'));assert.equal(result.players.find(p=>p.id===result.me).score,words.reduce((n,w)=>n+letterPoints(w),0));a.send({type:'restart'});assert.ok((await a.wait(phase('lobby'))).players.every(p=>p.score===0))});
test('solo il primo che termina può avviare il timer, anche se non guida la stanza',async t=>{const{a,b}=await joinTwo(t,{roundMs:180},{bots:0,rounds:1});a.send({type:'start'});const playing=await b.wait(phase('playing'));a.send({type:'startTimer'});await a.wait(m=>m.type==='error');b.send({type:'answers',answers:wordsFor(playing.letter)});await b.wait(m=>m.type==='saved');b.send({type:'finish'});const announced=await b.wait(m=>phase('playing')(m)&&m.finisher);assert.equal(announced.finisher.name,'Giulia');assert.equal(announced.deadline,0);assert.ok(announced.players.every(p=>!('answers'in p)));a.send({type:'startTimer'});await a.wait(m=>m.type==='error');b.send({type:'startTimer'});const countdown=await a.wait(m=>phase('playing')(m)&&m.deadline>0);assert.ok(countdown.deadline>countdown.now);const review=await a.wait(phase('review'));assert.ok(review.players.find(p=>p.id===review.me).points.every(n=>n===0))});
test('Luigini→Luigino e Mila→Milano visibili e validi, lettere mancanti senza punti aggiuntivi',async t=>{const{a,b,game,session}=await joinTwo(t,{}, {bots:0,rounds:1});game.rooms.get(session.code).used=alphabet.filter(l=>l!=='L');a.send({type:'start'});await a.wait(phase('playing'));await finishAndStart(a,['Luigini','Lima','Lima','Lupo']);const review=await a.wait(phase('review')),me=review.players.find(p=>p.id===review.me);assert.equal(me.verdicts[0].word,'Luigino');assert.equal(me.verdicts[0].status,'known');assert.ok(me.verdicts[0].accepted);assert.deepEqual(me.points,[7,4,4,4]);assert.equal(me.answers[0],'Luigini')});
test('soglia 2/3 nel punteggio finale: Mila vale 4, Mil e vuoti valgono 0',async t=>{const{a,b,game,session}=await joinTwo(t,{}, {bots:0,rounds:1});game.rooms.get(session.code).used=alphabet.filter(l=>l!=='M');a.send({type:'start'});await a.wait(phase('playing'));b.send({type:'answers',answers:['','Matita','Mil','']});await b.wait(m=>m.type==='saved');await finishAndStart(a,['Marco','Matita','Mila','Mucca']);const review=await a.wait(phase('review')),me=review.players.find(p=>p.id===review.me),other=review.players.find(p=>p.id!==review.me);assert.deepEqual(me.points,[5,6,4,5]);assert.deepEqual(other.points,[0,6,0,0]);assert.equal(me.verdicts[2].word,'Milano');assert.ok(me.verdicts[2].completion);assert.equal(other.verdicts[2].status,'incomplete')});
test('parole non note revisionabili e nessuna modifica delle risposte dopo scadenza',async t=>{const{a,b}=await joinTwo(t,{}, {bots:0,rounds:1});a.send({type:'start'});const playing=await a.wait(phase('playing'));const words=wordsFor(playing.letter);words[0]=playing.letter+'parolasconosciuta';await finishAndStart(a,words);let review=await a.wait(phase('review'));const me=review.me;b.send({type:'verdict',id:me,category:0,accepted:true});await b.wait(m=>m.type==='error');a.send({type:'verdict',id:me,category:0,accepted:true});review=await a.wait(m=>phase('review')(m)&&m.players.find(p=>p.id===me).verdicts[0].accepted);a.send({type:'answers',answers:['','','','']});a.send({type:'next'});const result=await a.wait(phase('finished'));assert.equal(result.players.find(p=>p.id===me).score,words.reduce((n,w)=>n+letterPoints(w),0))});
test('computer termina, si annuncia e avvia automaticamente il timer',async t=>{const{client}=await setup(t,{botDelayMs:5,timerStartDelayMs:50});for(const bots of[1,3]){const a=await client();create(a,{humans:1,bots,rounds:1,difficulty:'hard'});await a.wait(phase('lobby'));a.send({type:'start'});const announced=await a.wait(m=>phase('playing')(m)&&m.finisher);assert.ok(announced.finisher.bot);assert.equal(announced.deadline,0);assert.ok(announced.players.every(p=>!('answers'in p)));await a.wait(m=>phase('playing')(m)&&m.deadline>0);const review=await a.wait(phase('review'));assert.ok(review.players.some(p=>p.bot&&p.answers.every(Boolean)))}});
test('riconnessione senza duplicati e trasferimento guida',async t=>{const{a,b,client,session}=await joinTwo(t,{}, {bots:0});a.ws.close();await once(a.ws,'close');await b.wait(m=>phase('lobby')(m)&&m.host===m.me);const d=await client();d.send({type:'resume',code:session.code,token:'sbagliato'});await d.wait(m=>m.type==='error');d.send({...session,type:'resume'});const resumed=await d.wait(phase('lobby'));assert.equal(resumed.players.length,2);assert.equal(resumed.players.find(p=>p.id===resumed.me).name,'Paolo')});
test('limiti: 10 umani più computer, 0 computer solo con almeno due umani',async t=>{const{client,url}=await setup(t);const a=await client();for(const invalid of[{humans:0},{humans:11},{humans:1,bots:0},{bots:-1},{bots:4},{difficulty:'altro'}]){create(a,invalid);await a.wait(m=>m.type==='error')}create(a,{humans:10,bots:3});const session=await a.wait(m=>m.type==='session');await a.wait(phase('lobby'));let lobby;for(let i=1;i<10;i++){const p=await client();p.send({type:'join',name:'Persona '+i,code:session.code});lobby=await p.wait(phase('lobby'))}assert.equal(lobby.players.length,13);const extra=await client();extra.send({type:'join',name:'Undicesimo',code:session.code});await extra.wait(m=>m.type==='error');a.ws.send('non-json');await a.wait(m=>m.type==='error');assert.equal((await fetch(url.replace('ws:','http:')+'/health')).status,200)});
test('la CPU cambia soprannome a ogni nuova partita e rivincita, restando stabile nei turni',async t=>{
 const{client}=await setup(t,{botDelayMs:5,timerStartDelayMs:5});const a=await client();create(a,{humans:1,bots:1,rounds:1});
 const lobby=await a.wait(phase('lobby')),first=lobby.players.find(p=>p.bot);
 a.send({type:'start'});const playing=await a.wait(phase('playing'));assert.equal(playing.players.find(p=>p.bot).name,first.name);
 await a.wait(phase('review'));a.send({type:'next'});await a.wait(phase('finished'));a.send({type:'restart'});
 const rematch=await a.wait(phase('lobby')),second=rematch.players.find(p=>p.bot);assert.notEqual(second.name,first.name);assert.equal(second.id,first.id);
 const b=await client();create(b,{humans:1,bots:1});const other=await b.wait(phase('lobby'));assert.ok(![first.name,second.name].includes(other.players.find(p=>p.bot).name));
});
test('pausa personale, ripresa e salto: il timer comune continua e il turno successivo riparte',async t=>{
 const{a,b}=await joinTwo(t,{roundMs:350},{bots:0,rounds:2});a.send({type:'start'});const playing=await a.wait(phase('playing'));
 const original=[wordsFor(playing.letter)[0],'','',''];a.send({type:'answers',answers:original});await a.wait(m=>m.type==='saved');
 a.send({type:'pauseTurn',paused:true});let paused=await a.wait(m=>phase('playing')(m)&&m.ownPaused);assert.deepEqual(paused.ownAnswers,original);
 a.send({type:'answers',answers:['Tentativo','','','']});await finishAndStart(b,wordsFor(playing.letter));paused=await a.wait(m=>phase('playing')(m)&&m.deadline>0);assert.ok(paused.ownPaused);assert.deepEqual(paused.ownAnswers,original);
 const deadline=paused.deadline;a.send({type:'pauseTurn',paused:false});const resumed=await a.wait(m=>phase('playing')(m)&&!m.ownPaused&&m.deadline>0);assert.equal(resumed.deadline,deadline);
 a.send({type:'skipTurn'});const skipped=await a.wait(m=>phase('playing')(m)&&m.ownSkipped);assert.deepEqual(skipped.ownAnswers,['','','','']);assert.equal(skipped.deadline,deadline);
 let review=await a.wait(phase('review'));assert.deepEqual(review.players.find(p=>p.id===review.me).points,[0,0,0,0]);a.send({type:'next'});const next=await a.wait(m=>phase('playing')(m)&&m.round===2);assert.equal(next.ownSkipped,false);assert.equal(next.ownPaused,false);
});
test('se tutti saltano si chiude il turno; se salta chi ha terminato il timer non resta bloccato',async t=>{
 const{a,b}=await joinTwo(t,{}, {bots:0,rounds:2});a.send({type:'start'});await a.wait(phase('playing'));a.send({type:'skipTurn'});await a.wait(m=>phase('playing')(m)&&m.ownSkipped);b.send({type:'skipTurn'});const review=await a.wait(phase('review'));assert.ok(review.players.every(p=>p.points.every(n=>n===0)));
 a.send({type:'next'});const playing=await a.wait(m=>phase('playing')(m)&&m.round===2);a.send({type:'answers',answers:wordsFor(playing.letter)});await a.wait(m=>m.type==='saved');a.send({type:'finish'});await a.wait(m=>phase('playing')(m)&&m.finisher);a.send({type:'skipTurn'});const started=await b.wait(m=>phase('playing')(m)&&m.round===2&&m.deadline>0);assert.ok(started.finisher);await a.wait(phase('review'));
});
test('vocabolario Hunspell e lessici ampi riconoscono i casi reali del telefono',()=>{
 assert.ok(dictionaryInfo.baseEntries>90000);assert.ok(dictionaryInfo.cities>7800);assert.ok(dictionaryInfo.names>400);
 for(const[l,c,w]of[['V',0,'Veronica'],['V',1,'Vela'],['V',2,'Verona'],['V',3,'Velociraptor'],['C',2,'Caltanissetta'],['G',3,'Gabbiano']])assert.equal(interpret(l,c,w)?.word,w);
 assert.equal(interpret('P',1,'Portacenere')?.source,'hunspell');assert.equal(interpret('P',3,'Portacenere'),null);assert.equal(interpret('V',2,'Verina')?.word,'Verona');
});
test('completamenti successivi sono annunciati in ordine senza riavviare il timer; risultati nascosti durante il gong',async t=>{
 const{a,b}=await joinTwo(t,{roundMs:350,revealDelayMs:100},{bots:0,rounds:1});a.send({type:'start'});const playing=await a.wait(phase('playing'));
 const countdown=await finishAndStart(a,wordsFor(playing.letter));b.send({type:'answers',answers:wordsFor(playing.letter)});await b.wait(m=>m.type==='saved');b.send({type:'complete'});
 const late=await a.wait(m=>phase('playing')(m)&&m.completions?.length===2);assert.equal(late.deadline,countdown.deadline);assert.equal(late.completions[0].elapsedMs,0);assert.equal(late.completions[1].elapsedMs,late.completions[1].at-late.completions[0].at);assert.deepEqual(late.completions.map(p=>p.name),['Paolo','Giulia']);
 const gong=await a.wait(phase('revealing'));assert.ok(gong.revealAt>gong.now);assert.ok(gong.players.every(p=>!('answers'in p)&&!('points'in p)));
 const review=await a.wait(phase('review'));assert.ok(review.now>=gong.revealAt);assert.ok(review.players.every(p=>p.answers.length===4));
});
test('quando tutti terminano il timer si ferma subito, anche con molto tempo residuo',async t=>{
 const{a,b}=await joinTwo(t,{roundMs:30000,revealDelayMs:70},{bots:0,rounds:1});a.send({type:'start'});const playing=await a.wait(phase('playing'));
 const countdown=await finishAndStart(a,wordsFor(playing.letter));b.send({type:'answers',answers:wordsFor(playing.letter)});await b.wait(m=>m.type==='saved');const sentAt=Date.now();b.send({type:'complete'});
 const end=await a.wait(phase('revealing'));assert.ok(Date.now()-sentAt<1500);assert.ok(countdown.deadline-end.now>25000);assert.equal(end.completions.length,2);
 const result=await a.wait(phase('review'));assert.ok(result.now>=end.revealAt);assert.ok(result.players.every(p=>p.points.every(n=>n>0)));
});
test('caffettiera è automaticamente valida nel risultato del turno e vale undici punti',async t=>{
 const{a,b,game,session}=await joinTwo(t,{roundMs:500},{bots:0,rounds:1});game.rooms.get(session.code).used=alphabet.filter(l=>l!=='C');
 a.send({type:'start'});await a.wait(phase('playing'));a.send({type:'answers',answers:['Carlo','Caffettiera','Como','Cane']});await a.wait(m=>m.type==='saved');a.send({type:'complete'});
 b.send({type:'skipTurn'});const review=await a.wait(phase('review')),me=review.players.find(p=>p.id===review.me);
 assert.equal(me.verdicts[1].word,'Caffettiera');assert.equal(me.verdicts[1].accepted,true);assert.equal(me.verdicts[1].status,'known');assert.equal(me.points[1],11);
});

test('Rotolo è un oggetto materiale: risposta invariata e sei punti nel risultato',async t=>{
 assert.deepEqual(interpret('R',1,'Rotolo'),{word:'Rotolo',corrected:false});
 assert.equal(interpret('R',1,'Rotoli')?.word,'Rotoli');
 const{a,b,game,session}=await joinTwo(t,{roundMs:500},{bots:0,rounds:1});game.rooms.get(session.code).used=alphabet.filter(l=>l!=='R');
 a.send({type:'start'});await a.wait(phase('playing'));a.send({type:'answers',answers:['Roberto','Rotolo','Roma','Ratto']});await a.wait(m=>m.type==='saved');a.send({type:'complete'});
 b.send({type:'skipTurn'});const review=await a.wait(phase('review')),me=review.players.find(p=>p.id===review.me);
 assert.equal(me.answers[1],'Rotolo');assert.equal(me.verdicts[1].word,'Rotolo');assert.equal(me.verdicts[1].accepted,true);assert.equal(me.verdicts[1].status,'known');assert.equal(me.points[1],6);
});

test('città del mondo e nomi italiani: Damasco vale sette punti senza dipendere da ricerche online',async t=>{
 for(const city of ['Damasco','Pechino','Città del Messico','Nuova Delhi','Monaco di Baviera','Addis Abeba','Algeri','Shanghai','Lione','Norimberga'])assert.equal(interpret(normalize(city)[0],2,city)?.word,city,city);
 assert.ok(dictionaryInfo.geography.places>60000);
 const{a,b,game,session}=await joinTwo(t,{roundMs:500},{bots:0,rounds:1});game.rooms.get(session.code).used=alphabet.filter(l=>l!=='D');
 a.send({type:'start'});await a.wait(phase('playing'));a.send({type:'answers',answers:['Davide','Dado','Damasco','Daino']});await a.wait(m=>m.type==='saved');a.send({type:'complete'});b.send({type:'skipTurn'});
 const review=await a.wait(phase('review')),me=review.players.find(p=>p.id===review.me);assert.equal(me.verdicts[2].accepted,true);assert.equal(me.verdicts[2].corrected,false);assert.equal(me.points[2],7);assert.ok(me.verdicts[2].sources.some(s=>s.name==='GeoNames'&&s.confirms));
});

test('maggioranza per 3 giocatori; parità con 2, 4, 6, 8 e 10 decisa da Google',async t=>{
 for(const count of [2,3,4,6,8,10]){
  let requests=0;const{client,game}=await setup(t,{verifyDeep:async()=>{requests++;return {accepted:true,summary:'Google conferma'}}});
  const clients=[];for(let i=0;i<count;i++)clients.push(await client());
  const a=clients[0];create(a,{humans:count,bots:0,rounds:1});const session=await a.wait(m=>m.type==='session');await a.wait(phase('lobby'));
  for(let i=1;i<count;i++){clients[i].send({type:'join',name:'Persona '+i,code:session.code});await clients[i].wait(phase('lobby'));}
  game.rooms.get(session.code).used=alphabet.filter(l=>l!=='D');a.send({type:'start'});const playing=await a.wait(phase('playing'));
  a.send({type:'answers',answers:['Drazopo','Dado','Damasco','Daino']});await a.wait(m=>m.type==='saved');a.send({type:'complete'});
  for(let i=1;i<count;i++)clients[i].send({type:'skipTurn'});
  const review=await a.wait(phase('review')),id=review.me;
  clients[1].send({type:'contest',id,category:0,reason:'Nome dubbio'});await a.wait(m=>phase('review')(m)&&m.pendingChallenges===1);
  a.send({type:'verdict',id,category:0,accepted:true});await a.wait(m=>m.type==='error'&&/contestata/.test(m.message));
  assert.equal(requests,0);
  for(let i=0;i<count;i++)clients[i].send({type:'challengeVote',id,category:0,accepted:count===3?i<2:i<count/2});
  const decided=await a.wait(m=>phase('review')(m)&&m.players.find(p=>p.id===id).points[0]===7);
  const c=decided.players.find(p=>p.id===id).verdicts[0].challenge;
  assert.equal(c.mode,count===3?'majority':'automatic');assert.equal(requests,count===3?0:1);assert.equal(decided.pendingChallenges,0);
 }
});

test('una parità non risolta da Google rimane dubbia; cambiando voto decide la maggioranza',async t=>{
 const{a,b,game,session}=await joinTwo(t,{verifyDeep:async()=>({accepted:null,summary:'Nessun riscontro conclusivo'})},{bots:0,rounds:1});game.rooms.get(session.code).used=alphabet.filter(l=>l!=='D');
 a.send({type:'start'});await a.wait(phase('playing'));a.send({type:'answers',answers:['Drazopo','Dado','Damasco','Daino']});await a.wait(m=>m.type==='saved');a.send({type:'complete'});b.send({type:'skipTurn'});
 const review=await a.wait(phase('review')),id=review.me;b.send({type:'contest',id,category:0,reason:''});await a.wait(m=>phase('review')(m)&&m.pendingChallenges===1);
 a.send({type:'challengeVote',id,category:0,accepted:true});b.send({type:'challengeVote',id,category:0,accepted:false});
 const tied=await a.wait(m=>phase('review')(m)&&!m.verifying&&m.players.find(p=>p.id===id).verdicts[0].challenge?.mode==='tie');assert.equal(tied.pendingChallenges,1);
 a.send({type:'next'});await a.wait(m=>m.type==='error');b.send({type:'challengeVote',id,category:0,accepted:true});await a.wait(m=>phase('review')(m)&&m.pendingChallenges===0&&m.players.find(p=>p.id===id).points[0]===7);
});

test('una parola accettata manualmente dal creatore resta contestabile e il dissenso impedisce i punti',async t=>{
 const{a,b,game,session}=await joinTwo(t,{roundMs:500,verifyDeep:async()=>({accepted:false,sources:[],summary:'Google non conferma il nome'})},{bots:0,rounds:1});game.rooms.get(session.code).used=alphabet.filter(l=>l!=='D');
 a.send({type:'start'});await a.wait(phase('playing'));a.send({type:'answers',answers:['Drazopo','Dado','Damasco','Daino']});await a.wait(m=>m.type==='saved');a.send({type:'complete'});b.send({type:'skipTurn'});const review=await a.wait(phase('review')),id=review.me;
 a.send({type:'verdict',id,category:0,accepted:true});await a.wait(m=>phase('review')(m)&&m.players.find(p=>p.id===id).points[0]===7);
 b.send({type:'contest',id,category:0,reason:'Non sono convinta che sia un nome'});await a.wait(m=>phase('review')(m)&&m.players.find(p=>p.id===id).verdicts[0].challenge&&!m.verifying);
 a.send({type:'challengeVote',id,category:0,accepted:true});b.send({type:'challengeVote',id,category:0,accepted:false});const disputed=await a.wait(m=>phase('review')(m)&&m.pendingChallenges===0&&!m.verifying&&m.players.find(p=>p.id===id).verdicts[0].challenge?.mode==='automatic');assert.equal(disputed.players.find(p=>p.id===id).points[0],0);
 a.send({type:'next'});await a.wait(phase('finished'));
});

test('CPU termina prima, Paolo dopo: entrambi annunciati e timer interrotto immediatamente',async t=>{
 const{client}=await setup(t,{roundMs:30000,botDelayMs:5,timerStartDelayMs:5,revealDelayMs:50});const a=await client();create(a,{humans:1,bots:1,rounds:1,difficulty:'hard'});await a.wait(phase('lobby'));a.send({type:'start'});
 const first=await a.wait(m=>phase('playing')(m)&&m.deadline>0);assert.ok(first.completions[0].bot);a.send({type:'answers',answers:wordsFor(first.letter)});await a.wait(m=>m.type==='saved');const sent=Date.now();a.send({type:'complete'});
 const end=await a.wait(phase('revealing'));assert.ok(Date.now()-sent<1000);assert.equal(end.completions.length,2);assert.equal(end.completions[1].name,'Paolo');assert.ok(first.deadline-end.now>25000);await a.wait(phase('review'));
});

test('una risposta vuota non viene interpretata come parola valida',()=>{assert.equal(interpret('P',1,''),null)});

test('Cose: le unità di misura non sono oggetti, gli strumenti restano validi',()=>{
 for(const word of ['Nanometro','nanometri','Nanometr','Picometro','Chilogrammo','Litro','Hertz','Volt','Nanosecondo'])assert.equal(interpret(word[0].toUpperCase(),1,word),null,word);
 for(const word of ['Termometro','Manometro','Cronometro','Metro','Micrometro','Candela','Nodo','Caffettiera','Pattumiera'])assert.ok(interpret(word[0].toUpperCase(),1,word),word);
});
test('Nanometro in Cose: zero punti con motivo esplicito, non modificabile in valida',async t=>{
 const{a,b,game,session}=await joinTwo(t,{}, {bots:0,rounds:1});game.rooms.get(session.code).used=alphabet.filter(l=>l!=='N');
 a.send({type:'start'});await a.wait(phase('playing'));
 await finishAndStart(a,['Norberto','Nanometro','Napoli','Nottola']);
 const review=await a.wait(phase('review')),me=review.players.find(p=>p.id===review.me);
 assert.deepEqual(me.points,[8,0,6,7]);assert.equal(me.verdicts[1].accepted,false);assert.equal(me.verdicts[1].status,'wrong-category');assert.match(me.verdicts[1].reason,/Unità di misura/);
 a.send({type:'verdict',id:me.id,category:1,accepted:true});await a.wait(m=>m.type==='error');
});

test('Norberto e Nottola sono validi nelle rispettive categorie; concetti astratti non sono Cose',()=>{
 assert.equal(interpret('N',0,'Norberto')?.word,'Norberto');assert.equal(letterPoints('Norberto'),8);
 assert.equal(interpret('N',3,'Nottola')?.word,'Nottola');assert.equal(letterPoints('Nottola'),7);
 for(const word of ['Felicità','Paura','Amore','Sogno','Musica','Suono','Pensiero','Camminare'])assert.equal(interpret(word[0].toUpperCase(),1,word),null,word);
});
test('le verifiche online aggiornano i punti senza anticipare le risposte e bloccano la conferma in corso',async t=>{
 let release;const result=new Promise(resolve=>{release=resolve});
 const{a,b}=await joinTwo(t,{verifyOnline:()=>result},{bots:0,rounds:1});
 a.send({type:'start'});const playing=await a.wait(phase('playing'));const words=wordsFor(playing.letter);words[0]=playing.letter+'nomeassente';
 await finishAndStart(a,words);const review=await a.wait(m=>phase('review')(m)&&m.verifying>0);
 assert.equal(review.players.find(p=>p.id===review.me).verdicts[0].checking,true);
 a.send({type:'next'});await a.wait(m=>m.type==='error');
 release({accepted:true,sources:[{name:'Wikizionario',url:'https://it.wiktionary.org/',available:true,confirms:true}]});
 const checked=await a.wait(m=>phase('review')(m)&&m.verifying===0);const me=checked.players.find(p=>p.id===checked.me);
 assert.equal(me.verdicts[0].source,'online');assert.equal(me.points[0],letterPoints(words[0]));
 a.send({type:'next'});await a.wait(phase('finished'));
});

test('Google verifica anche le parole del catalogo CPU e può rifiutarle o lasciarle dubbie',async t=>{
 const calls=[];const{a,b,game,session}=await joinTwo(t,{verifyOnline:async(word,category)=>{calls.push([word,category]);return {accepted:category===1?false:category===2?null:true,word,sources:[],summary:'Riscontro Google'}}},{bots:0,rounds:1});game.rooms.get(session.code).used=alphabet.filter(l=>l!=='D');
 a.send({type:'start'});await a.wait(phase('playing'));a.send({type:'answers',answers:['Davide','Dado','Damasco','Daino']});await a.wait(m=>m.type==='saved');a.send({type:'complete'});b.send({type:'skipTurn'});
 const result=await a.wait(m=>phase('review')(m)&&m.verifying===0),me=result.players.find(p=>p.id===result.me);assert.deepEqual(me.points,[6,0,0,5]);assert.deepEqual(calls.map(c=>c[0]),['Davide','Dado','Damasco','Daino']);assert.equal(me.verdicts[2].status,'unknown');
 b.send({type:'contest',id:me.id,category:0,reason:''});await b.wait(m=>m.type==='error'&&/dubbie/.test(m.message));
});
