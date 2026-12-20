import {key,spellingProposal} from './word-tools.mjs';
import {objectRejection} from './object-rules.mjs';
const agent='NomiCoseCitta/0.18 (https://github.com/paternapaolo-png/nomi-cose-citta)';
const patterns=[/nome proprio(?: di persona)?(?: italiano)? (?:maschile|femminile)|nome (?:di persona|proprio di persona)|prenome (?:maschile|femminile)|nome (?:maschile|femminile)|given name/i,/\b(?:oggetto materiale|strumento|utensile|dispositivo|apparecchio|contenitore|recipiente|indumento|calzatura|elettrodomestico|attrezzo|mobile|alimento|dolce|manoscritto|foglio|tessuto|carta|prodotto da forno|arredo|strumento di misura|moneta|edificio|albergo|hotel|struttura ricettiva|struttura finalizzata a contenere|impresa ricettiva|tool|instrument|device|utensil|container|appliance|food|pastry|building|coin)\b/i,null,/\b(?:animale|mammifero|pipistrello|chirottero|uccello|insetto|rettile|pesce|anfibio|mollusco|crostaceo|marsupiale|coleottero|aracnide|dinosauro|mustelide|mammal|bird|bat|insect|fish|reptile|amphibian|animal)\b/i];
const base=title=>String(title).replace(/\s*\([^)]*\)\s*$/,'');
const mentions=(text,word)=>(' '+String(text).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z]+/g,' ')+' ').includes(' '+String(word).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z]+/g,' ')+' ');
export function assessDescription(category,text){if(category===1&&/album musicale|serie televisiva|film del|film di|oggetto matematico|concetto astratto|forma geometrica|figura geometrica|mathematical object|abstract concept/i.test(text))return false;return !!patterns[category]?.test(text);}
export function createOpenWordVerifier({fetcher=fetch,timeoutMs=6500}={}){
 const cache=new Map(),pending=new Map();
 async function get(url,signal){const r=await fetcher(url,{headers:{'User-Agent':agent},signal});if(!r.ok)throw Error('Fonte non disponibile');return r.json();}
 async function check(word,category){
  const proposal=spellingProposal(word,category),canonical=proposal.word,signal=AbortSignal.timeout(timeoutMs),sources=[];
  const unknown=summary=>({accepted:null,word:canonical,corrected:proposal.corrected,sources,summary});
  const reason=category===1?objectRejection(word):null;
  if(reason?.startsWith('Unità di misura'))return {accepted:false,word,corrected:false,sources:[],summary:reason};
  const fromWiki=(data,allowRedirect=false)=>{
   if(data.type!=='standard'||!data.extract)return;
   const title=String(data.title||''),text=(data.description||'')+'. '+data.extract;
   if(!allowRedirect&&key(base(title))!==key(canonical)&&!mentions(text,canonical))return;
   const url=data.content_urls?.desktop?.page;if(!url?.startsWith('https://it.wikipedia.org/'))return;
   sources.push({name:'Wikipedia',url,available:true,confirms:assessDescription(category,text),description:text.slice(0,350)});
  };
  await Promise.allSettled([
   get('https://it.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(canonical),signal).then(data=>fromWiki(data,true)),
   get('https://www.wikidata.org/w/api.php?'+new URLSearchParams({action:'wbsearchentities',format:'json',language:'it',uselang:'it',type:'item',limit:'5',search:canonical}),signal).then(data=>{
    for(const entity of data.search||[]){
     if(!/^Q\d+$/.test(entity.id)||![entity.label,entity.match?.text].some(n=>key(base(n))===key(canonical)))continue;
     const description=String(entity.description||'');
     sources.push({name:'Wikidata',url:'https://www.wikidata.org/wiki/'+entity.id,available:true,confirms:assessDescription(category,description),description:description.slice(0,350)});
    }
   })
  ]);
  if(!sources.some(s=>s.confirms)&&!signal.aborted){
   try{
    const hint=['nome proprio di persona','strumento oggetto materiale','','animale'][category];
    const data=await get('https://it.wikipedia.org/w/api.php?'+new URLSearchParams({action:'query',list:'search',format:'json',srlimit:'3',srsearch:canonical+' '+hint}),signal);
    const pages=(data.query?.search||[]).filter(p=>key(base(p.title))===key(canonical)||mentions(p.snippet?.replace(/<[^>]*>/g,' '),canonical));
    await Promise.allSettled(pages.slice(0,2).map(p=>get('https://it.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(p.title),signal).then(fromWiki)));
   }catch{}
  }
  if(sources.some(s=>s.confirms))return {accepted:true,word:canonical,corrected:proposal.corrected,completion:proposal.completion||false,sources,summary:'Wikipedia o Wikidata confermano il significato nella categoria.'};
  return unknown('Le fonti libere non danno un riscontro conclusivo. Potete consultare Google e votare.');
 }
 return async(word,category,{fresh=false}={})=>{
  const k=category+':'+key(word),hit=cache.get(k);if(!fresh&&hit&&Date.now()-hit.at<(hit.result.accepted===true?3600000:60000))return hit.result;
  if(pending.has(k))return pending.get(k);
  const task=check(word,category).then(result=>{if(cache.size>=1000)cache.delete(cache.keys().next().value);cache.set(k,{at:Date.now(),result});return result}).finally(()=>pending.delete(k));pending.set(k,task);return task;
 };
}
export const verifyOpenWord=createOpenWordVerifier();
