// Ricerche a fine turno, mai completamento automatico durante la scrittura.
// Politica: https://operations.osmfoundation.org/policies/nominatim/
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {key,spellingProposal} from './word-tools.mjs';
const agent='NomiCoseCitta/0.18 (https://github.com/paternapaolo-png/nomi-cose-citta)';
const settlements=new Set(['city','town','village','hamlet','municipality','isolated_dwelling']);
export function assessCity(word,rows){
 for(const row of rows||[]){
  const kind=row.category||row.class,place=row.extratags?.place||row.type;
  if(!((kind==='place'&&settlements.has(place))||(kind==='boundary'&&settlements.has(row.addresstype))))continue;
  if(!['node','way','relation'].includes(row.osm_type)||!/^\d+$/.test(String(row.osm_id)))continue;
  const names=[row.name,...Object.entries(row.namedetails||{}).filter(([k])=>/^(name(?::[^:]+)?|official_name(?::[^:]+)?|alt_name(?::[^:]+)?|int_name)$/.test(k)).flatMap(([,v])=>String(v).split(';'))];
  if(!names.some(n=>key(n)===key(word)))continue;
  return {accepted:true,word,sources:[{name:'OpenStreetMap contributors · ODbL',url:'https://www.openstreetmap.org/'+row.osm_type+'/'+row.osm_id,available:true,confirms:true}],summary:'OpenStreetMap conferma «'+word+'» come centro abitato.'};
 }
 return {accepted:null,word,sources:[],summary:'OpenStreetMap non ha trovato un riscontro univoco. La risposta rimane dubbia.'};
}
export function createCityVerifier({fetcher=fetch,endpoint=process.env.NOMINATIM_URL||'https://nominatim.openstreetmap.org/search',cacheFile=null,intervalMs=1100,timeoutMs=8000,now=()=>Date.now()}={}){
 const cache=new Map(),pending=new Map();let tail=Promise.resolve(),lastStart=0,save=Promise.resolve();
 const loaded=cacheFile?readFile(cacheFile,'utf8').then(json=>{for(const[k,v]of Object.entries(JSON.parse(json)))if(v?.at&&v.result)cache.set(k,v)}).catch(()=>{}):Promise.resolve();
 async function verify(word,{fresh=false}={}){
  const proposal=spellingProposal(word,2),canonical=proposal.word,k=key(canonical),deadline=now()+timeoutMs;
  const finish=r=>({...r,word:canonical,corrected:proposal.corrected,completion:proposal.completion||false,links:[{name:'Google Maps · consultazione',url:'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(canonical)}]});
  const unknown=summary=>finish({accepted:null,sources:[],summary});
  if(!k||k.length<2)return unknown('Risposta troppo breve.');
  if(process.env.OSM_ENABLED==='false')return unknown('Verifica OpenStreetMap temporaneamente sospesa.');
  await loaded;
  const hit=cache.get(k);if(hit&&now()-hit.at<(hit.result.accepted===true?86400000:300000))return finish(hit.result);
  if(pending.has(k))return finish(await pending.get(k));
  if(pending.size>=10)return unknown('Servizio occupato: consulta la mappa e chiedi il voto.');
  const task=tail.then(async()=>{
   const delay=Math.max(0,lastStart+intervalMs-now());if(now()+delay>=deadline)return {accepted:null,sources:[],summary:'Verifica in attesa: chiedi una revisione.'};
   if(delay)await new Promise(r=>setTimeout(r,delay));lastStart=now();
   try{
    const url=new URL(endpoint);if(url.protocol!=='https:')throw Error('Endpoint non sicuro');
    url.search=new URLSearchParams({city:canonical,format:'jsonv2',limit:'5',namedetails:'1',extratags:'1','accept-language':'it'}).toString();
    const response=await fetcher(url.href,{headers:{'User-Agent':agent,Referer:'https://nomi-cose-citta-anky.onrender.com/'},signal:AbortSignal.timeout(Math.max(1,deadline-now()))});
    if(!response.ok)throw Error('Fonte non disponibile');
    const result=assessCity(canonical,await response.json());cache.set(k,{at:now(),result});
    if(cache.size>2000)cache.delete(cache.keys().next().value);
    if(cacheFile)save=save.then(async()=>{await mkdir(dirname(cacheFile),{recursive:true});await writeFile(cacheFile,JSON.stringify(Object.fromEntries(cache)))}).catch(()=>{});
    return result;
   }catch{return {accepted:null,sources:[],summary:'OpenStreetMap non è raggiungibile. La risposta rimane da verificare.'};}
  });
  tail=task.catch(()=>{});pending.set(k,task);try{return finish(await task)}finally{pending.delete(k)}
 }
 return verify;
}
export const verifyCity=createCityVerifier({cacheFile:process.env.OSM_CACHE_FILE||fileURLToPath(new URL('./osm-cache.json',import.meta.url))});
