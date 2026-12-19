import {lookupSources,assessSources} from './online-verification.mjs';
import {cityEvidence} from './geography.mjs';
import {objectRejection} from './object-rules.mjs';
export function researchLinks(word,category){
 const hint=['nome di persona','oggetto materiale','città','animale'][category];
 const links=[{name:'Google',url:'https://www.google.com/search?q='+encodeURIComponent(word+' '+hint)}];
 if(category===2)links.push({name:'Google Maps',url:'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(word)});
 return links;
}
async function thematicWikipedia(word,category,fetcher){
 const hint=['nome di persona','oggetto','città','animale'][category];
 const get=async url=>{const response=await fetcher(url,{signal:AbortSignal.timeout(5500),headers:{'User-Agent':'NomiCoseCitta/0.17 detailed review'}});if(!response.ok)throw Error();return response.json();};
 try{
  const search=await get('https://it.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=3&srsearch='+encodeURIComponent(word+' '+hint));
  const normalize=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLocaleLowerCase('it-IT');
  const pages=(search.query?.search||[]).filter(p=>normalize(p.title.replace(/\s*\([^)]*\)\s*$/,''))===normalize(word));
  if(!pages.length)return [];
  const data=await get('https://it.wikipedia.org/w/api.php?action=query&prop=extracts|pageprops&explaintext=1&exintro=1&format=json&pageids='+pages.map(p=>p.pageid).join('|'));
  return Object.values(data.query?.pages||{}).filter(p=>p.extract&&!Object.hasOwn(p.pageprops||{},'disambiguation')).map(p=>{
   const source={name:'Wikipedia',url:'https://it.wikipedia.org/?curid='+p.pageid,text:p.extract.slice(0,2000),available:true};
   return {...assessSources(category,[source]).sources[0],name:'Wikipedia · ricerca tematica'};
  });
 }catch{return [];}
}
export async function verifyContestedWord(word,category,fetcher=fetch){
 // Salta la cache degli esiti: una contestazione richiede riscontri nuovi.
 const [live,thematic]=await Promise.all([lookupSources(word,fetcher),thematicWikipedia(word,category,fetcher)]),result=assessSources(category,live);
 const geographic=category===2?cityEvidence(word):[],reason=category===1?objectRejection(word):null;
 const sources=[...geographic,...result.sources,...thematic];
 let accepted=reason?false:result.accepted;
 if(!reason&&geographic.some(s=>s.confirms))accepted=true;
 if(!reason&&thematic.some(s=>s.confirms)&&result.sources.some(s=>s.name!=='Wikipedia'&&s.confirms))accepted=true;
 return {accepted,sources,links:researchLinks(word,category),
  summary:reason||(accepted===true?'Le fonti consultate confermano la categoria.':'I riscontri disponibili non sono conclusivi. Consultate le fonti e confrontatevi prima di votare.')};
}
