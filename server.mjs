import http from 'node:http';
import { verifyWordOnline,verificationStatus } from './online-verification.mjs';
import { wordInfo } from './word-info.mjs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomBytes, randomInt } from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { categories, dictionary, normalize, interpret, incompletePrefix, alphabet, letterPoints,dictionaryInfo,objectRejection } from './dictionary.mjs';
import {cityEvidence} from './geography.mjs';
import {verifyContestedWord} from './deep-verification.mjs';

const htmlPath = fileURLToPath(new URL('./index.html', import.meta.url));
const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const cleanName = value => String(value ?? '').replace(/[\x00-\x1f<>]/g, '').trim().slice(0, 20);
const botLevels = {
    easy: {chance:60, from:.55, to:.95},
    medium: {chance:85, from:.3, to:.8},
    hard: {chance:98, from:.12, to:.45}
};
const fail = message => { throw new Error(message); };
const secret = () => randomBytes(24).toString('hex');

export function createGameServer({ roundMs, botDelayMs, timerStartDelayMs = 1500, revealDelayMs = 2000, verifyOnline = verifyWordOnline, verifyDeep = verifyContestedWord } = {}) {
    const rooms = new Map();
    const usedBotNames=new Set();let botNameCounter=0;
    function newBotName(){
        const first=['Pixo','Nubo','Zipo','Lumo','Tiko','Bibo','Nexo','Robo','Volo','Mimo','Kiro','Zumo','Filo','Dodo','Pipo','Nilo'];
        const last=['Lampo','Stella','Turbo','Menta','Blu','Sprint','Sole','Vento','Pepe','Luna','Razzo','Brio','Flash','Miele','Fulmine','Piuma'];
        let name;
        for(let attempt=0;;attempt++){
            name=first[randomInt(first.length)]+last[randomInt(last.length)]+(attempt>=16?' '+(++botNameCounter):'')+' · CPU';
            if(!usedBotNames.has(name))break;
        }
        usedBotNames.add(name);return name;
    }
    const server = http.createServer(async (req, res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        if (req.url === '/updates/latest.json' || req.url === '/updates/app.apk') {
            const apk = req.url.endsWith('.apk');
            try {
                const file=await readFile(new URL(apk?'./app.apk':'./latest.json',import.meta.url));
                res.writeHead(200,{'Content-Type':apk?'application/vnd.android.package-archive':'application/json','Content-Length':file.length,'Cache-Control':'no-store',...(apk?{'Content-Disposition':'attachment; filename="Nomi-Cose-Citta.apk"'}:{})});
                res.end(file);
            } catch { res.writeHead(404);res.end(); } return;
        }
        if (req.url === '/.well-known/assetlinks.json') {
            try { const json = await readFile(new URL('./assetlinks.json',import.meta.url));res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'public, max-age=300'});res.end(json); }
            catch { res.writeHead(404);res.end(); } return;
        }
        if (req.url === '/health') { res.writeHead(200, {'Content-Type':'application/json'}); res.end('{"ok":true}'); return; }
        if (req.url === '/verification/status') { res.writeHead(200, {'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':'*'}); res.end(JSON.stringify(verificationStatus())); return; }
        if (req.url !== '/' && !req.url?.startsWith('/?')) { res.writeHead(404); res.end(); return; }
        try { const html = await readFile(htmlPath); res.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'}); res.end(html); }
        catch { res.writeHead(500); res.end('Interfaccia non disponibile'); }
    });
    const wss = new WebSocketServer({ server, maxPayload: 8192, perMessageDeflate: false });
    const send = (ws, data) => { if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data)); };
    const humans = room => room.players.filter(p => !p.bot);
    const online = room => humans(room).filter(p => p.ws?.readyState === WebSocket.OPEN);
    const host = (room, player) => { if (room.host !== player.id) fail('Solo chi guida la stanza può farlo.'); };
    function updateChallenges(room){
        if(room.phase!=='review')return;
        const voters=humans(room).filter(p=>!p.departed);
        for(const player of room.players)for(const verdict of player.verdicts||[]){
            const c=verdict.challenge;if(!c)continue;
            const yes=voters.filter(p=>c.votes[p.id]===true).length,no=voters.filter(p=>c.votes[p.id]===false).length;
            c.yes=yes;c.no=no;c.totalVoters=voters.length;c.majority=Math.floor(voters.length/2)+1;
            const missing=voters.length-yes-no;
            if(yes>=c.majority||no>=c.majority){
                c.mode='majority';c.pendingVotes=0;verdict.accepted=c.allowPoints&&yes>=c.majority;
            }else if(missing){
                c.mode='voting';c.pendingVotes=missing;verdict.accepted=false;
            }else if(voters.length){
                verdict.accepted=!verdict.checking&&c.allowPoints&&c.recommendation===true;
                c.mode=verdict.checking?'researching':typeof c.recommendation==='boolean'?'automatic':'tie';
                c.pendingVotes=typeof c.recommendation==='boolean'?0:1;
                if(!c.tieAttempted){c.tieAttempted=true;resolveTie(room,verdict,player.verdicts.indexOf(verdict));}
            }else{c.mode='voting';c.pendingVotes=0;verdict.accepted=false;}
            c.status=verdict.checking?'researching':c.pendingVotes?'voting':verdict.accepted?'accepted':'rejected';
        }
    }
    function resolveTie(room,verdict,category){
        const challenge=verdict.challenge,round=room.round;
        verdict.checking=true;challenge.mode='researching';room.verifying=(room.verifying||0)+1;
        let timer;
        const timeout=new Promise(resolve=>{timer=setTimeout(()=>resolve({accepted:null,summary:'Le fonti gratuite non hanno risolto la parità. Potete rivedere i voti o riprovare la ricerca.'}),9000);timer.unref();});
        Promise.race([Promise.resolve().then(()=>verifyDeep(verdict.word,category)),timeout]).then(result=>{
            if(room.phase!=='review'||room.round!==round||verdict.challenge!==challenge)return;
            challenge.recommendation=typeof result?.accepted==='boolean'?result.accepted:null;
            challenge.summary=String(result?.summary||'Le fonti gratuite non hanno risolto la parità.').slice(0,600);
            challenge.links=result?.links||[];verdict.sources=result?.sources||[];verdict.searchSuggestions=result?.searchSuggestions||'';
            if(result?.accepted===true&&result.word){verdict.word=result.word;verdict.corrected=!!result.corrected;}
        }).catch(()=>{challenge.summary='Le fonti gratuite non sono raggiungibili. La parità rimane da risolvere.';}).finally(()=>{
            clearTimeout(timer);
            if(room.phase!=='review'||room.round!==round||verdict.challenge!==challenge)return;
            verdict.checking=false;room.verifying=Math.max(0,room.verifying-1);broadcast(room);
        });
    }
    const snapshot = (room, me) => ({
        type: 'state', code: room.code, me: me.id, host: room.host, phase: room.phase,
        config: room.config, verification:verificationStatus(), verifying:room.verifying||0, pendingChallenges:room.players.flatMap(p=>p.verdicts||[]).filter(v=>v.challenge&&(v.checking||v.challenge.pendingVotes)).length, round: room.round, letter: room.letter, deadline: room.deadline,
        now: Date.now(), finisher:room.finisher || null, completions:room.completions||[], revealAt:room.revealAt||0, categories,
        ownAnswers: me.answers, ownFinished:!!me.finished, ownPaused:!!me.paused, ownSkipped:!!me.skipped,
        players: room.players.map(p => ({id:p.id, name:p.name, bot:p.bot, online:p.bot || p.ws?.readyState === WebSocket.OPEN, score:p.score,
            ...(room.phase === 'review' || room.phase === 'finished' ? {answers:p.answers, verdicts:p.verdicts, points:p.points,skipped:!!p.skipped,departed:!!p.departed} : {})}))
    });
    function broadcast(room) { updateChallenges(room);if(room.phase==='review')calculate(room);room.updated = Date.now(); humans(room).forEach(p => send(p.ws, snapshot(room, p))); }
    function cancelTimers(room) { for (const t of room.timers) clearTimeout(t); room.timers = []; }
    function schedule(room, fn, delay) { const t = setTimeout(fn, delay); t.unref(); room.timers.push(t); }
    function calculate(room) {
        for (const p of room.players) p.points = categories.map((_, c) => {
            if (!p.verdicts[c].accepted) return 0;
            return letterPoints(p.answers[c]);
        });
    }
    function review(room) {
        if (room.phase !== 'playing' && room.phase !== 'revealing') return;
        cancelTimers(room); room.phase = 'review';
        for (const p of room.players) p.verdicts = categories.map((_, c) => {
            const word = normalize(p.answers[c]);
            // In produzione il catalogo della CPU non decide più la validità.
            if(verifyOnline){const eligible=word.startsWith(room.letter)&&word.replace(/[^A-Z]/g,'').length>=2&&/^[A-Z '\-]+$/.test(word);return {eligible,accepted:false,status:eligible?'unknown':'invalid',word:p.answers[c],corrected:false,source:'open-sources'};}
            const reason = c===1 ? objectRejection(word) : null;
            const match = interpret(room.letter, c, word);
            const incomplete = !match && incompletePrefix(room.letter,c,word);
            const eligible = !reason && (!!match || (word.startsWith(room.letter) && word.length >= 2 && /^[A-Z '\-]+$/.test(word)));
            return { reason, eligible, accepted: !!match, status: reason?'wrong-category':incomplete?'incomplete':!eligible ? 'invalid' : match ? 'known' : 'unknown', word:match?.word || p.answers[c], corrected:!!match?.corrected, completion:!!match?.completion,source:match?.source||'category',...(c===2&&match?{sources:cityEvidence(match.word)}:{}) };
        });
        const checks=[];room.verifying=0;
        if(verifyOnline)for(const player of room.players)player.verdicts.forEach((verdict,category)=>{
            if(verdict.status==='unknown' && verdict.eligible){verdict.checking=true;checks.push({player,verdict,category});}
        });
        room.verifying=checks.length;calculate(room);broadcast(room);
        const round=room.round;
        for(const {player,verdict,category} of checks)Promise.resolve().then(()=>verifyOnline(verdict.word,category)).then(result=>{
            if(room.phase!=='review'||room.round!==round)return;
            if(verdict.challenge)return;
            verdict.verificationError=result.serviceError||'';verdict.sources=result.sources||[];verdict.searchSuggestions=result.searchSuggestions||'';verdict.reason=result.summary||'';
            if(result.accepted===true){verdict.accepted=true;verdict.status='known';verdict.source='online';verdict.word=result.word||verdict.word;verdict.corrected=!!result.corrected;}
            else if(result.accepted===false){verdict.accepted=false;verdict.status='wrong-category';}
        }).catch(()=>{}).finally(()=>{
            if(room.phase!=='review'||room.round!==round)return;
            verdict.checking=false;room.verifying=Math.max(0,room.verifying-1);calculate(room);broadcast(room);
        });
    }
    function beginReveal(room){
        if(room.phase!=='playing')return;
        cancelTimers(room);room.phase='revealing';room.revealAt=Date.now()+revealDelayMs;
        broadcast(room);schedule(room,()=>review(room),revealDelayMs);
    }
    function startCountdown(room) {
        if (room.phase !== 'playing' || room.deadline || !room.finisher) return;
        room.deadline = Date.now() + (roundMs ?? room.config.seconds*1000);
        schedule(room, () => beginReveal(room), room.deadline-Date.now()); broadcast(room);
    }
    function finishAnswers(room, player) {
        if (room.phase !== 'playing' || player.finished || player.skipped || player.paused) return false;
        player.finished=true;
        const completion={id:player.id,name:player.name,bot:player.bot,at:Date.now()};
        completion.elapsedMs = room.completions.length ? Math.max(0,completion.at-room.completions[0].at) : 0;
        room.completions.push(completion);
        if(!room.finisher)room.finisher=completion;
        broadcast(room);
        if(room.players.every(p=>p.finished||p.skipped||p.departed)){beginReveal(room);return true;}
        if (player.bot && room.finisher.id===player.id) schedule(room, () => startCountdown(room), timerStartDelayMs);
        return true;
    }
    function startRound(room) {
        cancelTimers(room);
        const remaining = alphabet.filter(l => !room.used.includes(l));
        room.letter = remaining[randomInt(remaining.length)]; room.used.push(room.letter);
        room.round++; room.phase = 'playing'; room.finisher = null;room.completions=[];room.revealAt=0;room.verifying=0;
        const duration = room.config.seconds * 1000;
        room.deadline = 0;
        room.started = Date.now();
        room.players.forEach(p => { p.answers = ['', '', '', '']; p.points = [0,0,0,0]; p.verdicts = []; p.finished=false; p.paused=false; p.skipped=false; });
        for (const p of room.players.filter(p => p.bot)) {
            const level = botLevels[room.config.difficulty];
            categories.forEach((_, c) => {
                const low = Math.max(1500, Math.floor(duration*level.from));
                const high = Math.max(low+1, Math.floor(duration*level.to));
                const delay = botDelayMs ?? Math.min(duration-500, randomInt(low,high));
                const think = () => {
                    if (room.phase !== 'playing' || p.finished || p.paused || p.skipped || (room.deadline && Date.now() >= room.deadline)) return;
                    // I computer rispondono durante il turno e non leggono le risposte degli umani.
                    let words = [...dictionary[room.letter][c]];
                    if (room.config.difficulty === 'easy') words.sort((a,b)=>letterPoints(a)-letterPoints(b));
                    if (room.config.difficulty === 'hard') words.sort((a,b)=>letterPoints(b)-letterPoints(a));
                    if (room.config.difficulty !== 'medium') words = words.slice(0,2);
                    if (randomInt(100) < level.chance) p.answers[c] = words[randomInt(words.length)];
                    if (p.answers.every(Boolean)) finishAnswers(room,p);
                    else if (!p.answers[c]) schedule(room,think,botDelayMs ?? Math.max(2000,Math.floor(duration*(1-level.chance/100))));
                };
                schedule(room, think, delay);
            });
        }
        broadcast(room);
    }
    function detach(ws, leaving = false) {
        const room = ws.room, p = ws.player;
        if (!room || !p || p.ws !== ws) return;
        p.ws = null;
        if (room.phase==='playing' && room.finisher?.id===p.id && !room.deadline) {
            schedule(room,()=>{if(!p.ws)startCountdown(room)},10000);
        }
        if (leaving) {
            p.token = secret();
            p.departed=true;
            if (room.phase === 'lobby' || room.phase === 'finished') room.players = room.players.filter(x => x !== p);
        }
        if (room.host === p.id) room.host = online(room)[0]?.id ?? room.host;
        ws.room = null; ws.player = null;
        if (!humans(room).length) { cancelTimers(room); rooms.delete(room.code); }
        else if(room.phase==='playing'&&room.players.every(q=>q.finished||q.skipped||q.departed))beginReveal(room);
        else broadcast(room);
    }
    wss.on('connection', ws => {
        ws.alive = true; ws.on('pong', () => { ws.alive = true; });
        ws.windowStart = Date.now(); ws.messages = 0;
        ws.on('message', async data => {
            try {
                if (Date.now() - ws.windowStart > 10000) { ws.windowStart = Date.now(); ws.messages = 0; }
                if (++ws.messages > 100) { ws.close(1008, 'Troppi messaggi'); return; }
                let m; try { m = JSON.parse(data); } catch { fail('Messaggio non valido.'); }
                if (!m || typeof m !== 'object') fail('Messaggio non valido.');
                if (m.type === 'create' || m.type === 'join' || m.type === 'resume') {
                    if (ws.room) fail('Sei già in una stanza.');
                    let room, player;
                    if (m.type === 'resume') {
                        room = rooms.get(String(m.code)); player = room?.players.find(p => p.token === m.token && !p.bot);
                        if (!player) fail('Sessione scaduta. Rientra nella stanza.');
                        if (player.ws) { const old = player.ws; player.ws = null; old.close(1000, 'Sessione riaperta'); }
                    } else {
                        const name = cleanName(m.name); if (!name) fail('Inserisci il tuo nome.');
                        if (m.type === 'create') {
                            const { humans: humanCount, bots, rounds, seconds } = m;
                            const difficulty = m.difficulty ?? 'medium';
                            if (!integer(humanCount, 1, 10) || !integer(bots, 0, 3) || humanCount+bots < 2 || !integer(rounds, 1, 10) || ![30,60,90,120].includes(seconds)) fail('Scegli da 1 a 10 persone; se giochi da solo attiva il computer partecipante.');
                            if (!Object.hasOwn(botLevels, difficulty)) fail('Livello computer non valido.');
                            const seats = humanCount + bots;
                            if (rooms.size >= 300) fail('Server pieno, riprova più tardi.');
                            let code; do { code = randomBytes(4).toString('hex').slice(0,6).toUpperCase(); } while (rooms.has(code));
                            room = {code, config:{humans:humanCount,seats,bots,rounds,seconds,difficulty}, players:[], host:null, phase:'lobby', round:0, letter:'', deadline:0, timers:[], used:[], updated:Date.now()};
                            rooms.set(code, room);
                            for (let i=0; i<bots; i++) room.players.push({id:secret(), bot:true, name:newBotName(), score:0, answers:['','','','']});
                        } else {
                            room = rooms.get(String(m.code).trim().toUpperCase());
                            if (!room) fail('Stanza non trovata. Controlla il codice.');
                            if (room.phase !== 'lobby') fail('La partita è già iniziata.');
                            if (humans(room).length >= room.config.humans) fail('La stanza è piena.');
                        }
                        player = {id:secret(), token:secret(), name, bot:false, score:0, answers:['','','','']};
                        room.players.push(player);
                        if (!room.host) room.host = player.id;
                    }
                    ws.room = room; ws.player = player; player.ws = ws;
                    if (!online(room).some(p => p.id === room.host)) room.host = player.id;
                    send(ws, {type:'session', code:room.code, token:player.token}); broadcast(room); return;
                }
                const room = ws.room, p = ws.player;
                if (!room || !p) fail('Entra prima in una stanza.');
                if (m.type === 'wordInfo') {
                    if (!['review','finished'].includes(room.phase)) fail('Dettagli disponibili a turno concluso.');
                    const target = room.players.find(q => q.id === m.id);
                    if (!target || !integer(m.category,0,3) || typeof m.requestId !== 'string' || m.requestId.length > 60) fail('Richiesta non valida.');
                    if (ws.infoPending) { send(ws,{type:'wordInfo',requestId:m.requestId,info:{available:false}}); return; }
                    ws.infoPending = true;
                    try { const info = await wordInfo(target.verdicts[m.category]?.word,fetch,{sources:target.verdicts[m.category]?.sources||[]}); send(ws,{type:'wordInfo',requestId:m.requestId,info}); }
                    finally { ws.infoPending = false; }
                    return;
                }
                if (m.type === 'leave') { detach(ws, true); send(ws, {type:'left'}); return; }
                if (m.type === 'remove') {
                    host(room,p); if (room.phase !== 'lobby') fail('Partita già iniziata.');
                    const target = room.players.find(q => q.id === m.id && !q.bot && !q.ws && q.id !== p.id);
                    if (!target) fail('Puoi liberare solo i posti di persone disconnesse.');
                    room.players = room.players.filter(q => q !== target); broadcast(room); return;
                }
                if (m.type === 'start') {
                    host(room,p); if (room.phase !== 'lobby') fail('Partita già iniziata.');
                    if (room.players.length !== room.config.seats || online(room).length !== humans(room).length) fail('Attendi tutti i giocatori: i posti devono essere occupati e connessi.');
                    startRound(room); return;
                }
                if (m.type === 'answers') {
                    if (room.phase !== 'playing' || p.finished || p.paused || p.skipped || (room.deadline && Date.now() >= room.deadline)) return;
                    if (!Array.isArray(m.answers) || m.answers.length !== 4 || m.answers.some(a => typeof a !== 'string' || a.length > 50)) fail('Risposte non valide.');
                    p.answers = m.answers.map(a => a.trim()); send(ws, {type:'saved'}); return;
                }
                if (m.type === 'finish' || m.type==='complete') {
                    if (room.phase !== 'playing' || p.finished || (room.deadline && Date.now()>=room.deadline)) fail('Hai già terminato o il tempo è scaduto.');
                    if(p.paused || p.skipped)fail('Riprendi il turno prima di terminare.');
                    if (!p.answers.every(a=>a.trim().length>=2)) fail('Inserisci una risposta in tutte le categorie prima di terminare.');
                    finishAnswers(room,p);
                    if(m.type==='complete' && room.finisher.id===p.id && !room.deadline)startCountdown(room);
                    return;
                }
                if(m.type==='pauseTurn'){
                    if(room.phase!=='playing'||p.finished||p.skipped||(room.deadline&&Date.now()>=room.deadline))fail('Questo turno non può essere messo in pausa.');
                    if(typeof m.paused!=='boolean')fail('Pausa non valida.');
                    p.paused=m.paused;broadcast(room);return;
                }
                if(m.type==='skipTurn'){
                    if(room.phase!=='playing'||p.skipped||(room.deadline&&Date.now()>=room.deadline))fail('Non puoi saltare questo turno.');
                    p.skipped=true;p.paused=false;p.answers=['','','',''];
                    if(room.players.every(q=>q.finished||q.skipped||q.departed)){broadcast(room);beginReveal(room);return;}
                    if(room.finisher?.id===p.id&&!room.deadline)startCountdown(room);
                    else broadcast(room);
                    return;
                }
                if (m.type === 'startTimer') {
                    if (room.phase!=='playing' || room.deadline || room.finisher?.id!==p.id) fail('Solo il primo giocatore che ha terminato può avviare il timer.');
                    startCountdown(room); return;
                }
                if(m.type==='contest'){
                    if(room.phase!=='review')fail('Puoi contestare prima della conferma finale dei punti.');
                    const target=room.players.find(q=>q.id===m.id);
                    if(!target||!integer(m.category,0,3)||typeof m.reason!=='string'||m.reason.length>250)fail('Contestazione non valida.');
                    const verdict=target.verdicts[m.category];
                    if(!target.answers[m.category]?.trim())fail('Una risposta vuota vale già zero.');
                    if(verdict.checking)fail('Attendi la ricerca in corso.');
                    if(verifyOnline&&verdict.status!=='unknown'&&!verdict.challenge)fail('La contestazione è disponibile solo per le risposte dubbie.');
                    const previous=verdict.challenge,requests={...(previous?.requests||{})};
                    if((requests[p.id]||0)>=2)fail('Hai già richiesto due revisioni per questa risposta.');
                    requests[p.id]=(requests[p.id]||0)+1;
                    if(previous){
                        if(previous.mode!=='tie')fail('La votazione è già in corso o conclusa.');
                        previous.requests=requests;previous.tieAttempted=false;previous.recommendation=null;
                    }else verdict.challenge={requests,by:p.name,reason:m.reason.replace(/[\x00-\x1f<>]/g,'').trim()||'Risposta dubbia',votes:{},allowPoints:verdict.eligible&&verdict.status!=='incomplete',recommendation:null,mode:'voting'};
                    verdict.accepted=false;broadcast(room);return;
                }
                if(m.type==='challengeVote'){
                    if(room.phase!=='review')fail('Votazione non disponibile.');
                    const target=room.players.find(q=>q.id===m.id);
                    if(!target||!integer(m.category,0,3)||typeof m.accepted!=='boolean')fail('Voto non valido.');
                    const verdict=target.verdicts[m.category],challenge=verdict.challenge;
                    if(!challenge||verdict.checking)fail('Attendi la ricerca approfondita prima di votare.');
                    if(verdict.checking)fail('Attendi il risultato della verifica.');
                    if(m.accepted&&!challenge.allowPoints)fail('La risposta non può ricevere punti: controlla il motivo e le fonti.');
                    challenge.votes[p.id]=m.accepted;broadcast(room);return;
                }
                if (m.type === 'verdict') {
                    host(room,p); if (room.phase !== 'review') fail('Revisione non disponibile.');
                    const target = room.players.find(q => q.id === m.id);
                    if (!target || !integer(m.category,0,3) || typeof m.accepted !== 'boolean') fail('Revisione non valida.');
                    const verdict = target.verdicts[m.category];
                    if(verdict.challenge)fail('Parola contestata: decide la maggioranza; in parità decide la verifica automatica gratuita.');
                    if(verdict.checking)fail('Verifica online in corso.');
                    if (verdict.status !== 'unknown' && !verdict.corrected && verdict.source!=='hunspell') fail('Questa parola è già verificata nella categoria.');
                    verdict.accepted = m.accepted;verdict.manualDecision={by:p.name,accepted:m.accepted}; calculate(room); broadcast(room); return;
                }
                if (m.type === 'next') {
                    host(room,p); if (room.phase !== 'review') fail('Concludi prima il turno.');
                    if(room.verifying)fail('Attendi le verifiche online prima di confermare i punti.');
                    updateChallenges(room);
                    if(room.players.some(q=>(q.verdicts||[]).some(v=>v.challenge?.pendingVotes)))fail('Attendi la maggioranza o il verdetto automatico sulle parità.');
                    room.players.forEach(q => { q.score += q.points.reduce((a,b) => a+b,0); });
                    if (room.round >= room.config.rounds) { room.phase = 'finished'; broadcast(room); }
                    else startRound(room);
                    return;
                }
                if (m.type === 'restart') {
                    host(room,p); if (room.phase !== 'finished') fail('La partita non è finita.');
                    room.round = 0; room.used = []; room.phase = 'lobby'; room.players.forEach(q => { q.score=0; q.answers=['','','','']; if(q.bot)q.name=newBotName(); }); broadcast(room); return;
                }
                fail('Azione sconosciuta.');
            } catch (e) { send(ws, {type:'error', message:e.message}); }
        });
        ws.on('close', () => detach(ws)); ws.on('error', () => {});
    });
    const maintenance = setInterval(() => {
        for (const ws of wss.clients) { if (!ws.alive) ws.terminate(); else { ws.alive=false; ws.ping(); } }
        for (const room of rooms.values()) if (!online(room).length && Date.now()-room.updated > 30*60*1000) { cancelTimers(room); rooms.delete(room.code); }
    }, 30000); maintenance.unref();
    async function close() {
        clearInterval(maintenance); rooms.forEach(cancelTimers); wss.clients.forEach(ws => ws.terminate());
        await new Promise(resolve => wss.close(resolve)); await new Promise(resolve => server.close(resolve));
    }
    return { server, rooms, close };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const { server } = createGameServer();
    server.listen(Number(process.env.PORT || 8790), process.env.HOST || '0.0.0.0', () => console.log('Nomi Cose Città: server in ascolto sulla porta '+server.address().port));
}
