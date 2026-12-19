// Riscontri su voci esatte; una pagina esistente da sola non prova la categoria.
// Non si ripubblicano le definizioni dei dizionari editoriali.
const cache=new Map(),pending=new Map();
const plain = text => String(text||'').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&[a-z#0-9]+;/gi,' ').replace(/\s+/g,' ').trim();
async function get(url,fetcher){
 const response=await fetcher(url,{signal:AbortSignal.timeout(5500),headers:{'User-Agent':'NomiCoseCitta/0.10 (word verification)'}});
 if(!response.ok)throw Error('Fonte non disponibile');
 const text=await response.text();if(text.length>2000000)throw Error('Voce troppo grande');return text;
}
export const onlineDictionaries=['Treccani','De Mauro','Wikizionario','Gabrielli–Hoepli','Sabatini Coletti'];
export async function lookupSources(word,fetcher=fetch){
 const lower=String(word).trim().toLocaleLowerCase('it-IT'),slug=encodeURIComponent(lower.replace(/ /g,'-'));
 const definitions=[
  {name:'Treccani',url:'https://www.treccani.it/vocabolario/'+slug+'/',read:async(url)=>{
   const html=await get(url,fetcher),json=html.match(/<script[^>]+id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
   if(!json)return '';const data=JSON.parse(json[1]).props?.pageProps?.data;
   if(data?.titolo4url!==decodeURIComponent(slug))return '';return plain(data.content).slice(0,4000);
  }},
  {name:'De Mauro',url:'https://dizionario.internazionale.it/parola/'+slug,read:async(url)=>{
   const html=await get(url,fetcher);return plain(html.match(/<section\b[^>]*id="descrizione"[^>]*>([\s\S]*?)<\/section>/i)?.[1]).slice(0,4000);
  }},
  {name:'Wikizionario',url:'https://it.wiktionary.org/wiki/'+encodeURIComponent(lower.replace(/ /g,'_')),read:async()=>{
   const url='https://it.wiktionary.org/w/api.php?action=parse&prop=wikitext&format=json&formatversion=2&page='+encodeURIComponent(lower);
   const data=JSON.parse(await get(url,fetcher));let wiki=data.parse?.wikitext||'';
   const italian=wiki.match(/==\s*\{\{-it-\}\}\s*==([\s\S]*?)(?=\n==[^=]|$)/);
   if(!italian)return '';wiki=italian[1];
   return plain(wiki.split('\n').filter(line=>/^#[^:*#]/.test(line)).join(' ').replace(/\{\{[^{}]*\}\}/g,' ').replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g,'$1').replace(/'{2,}/g,'')).slice(0,4000);
  }},
  {name:'Gabrielli–Hoepli',url:'https://dizionari.repubblica.it/Italiano/'+lower[0].toUpperCase()+'/'+encodeURIComponent(lower)+'.html',read:async(url)=>{
   const html=await get(url,fetcher);
   const description=html.match(/<meta\b[^>]*name="description"[^>]*content="([^"]*)"/i)?.[1]||'';
   return description.toLocaleLowerCase('it-IT').startsWith(lower+':')?plain(description):'';
  }},
  {name:'Sabatini Coletti',url:'https://dizionari.corriere.it/dizionario_italiano/'+lower[0].toUpperCase()+'/'+encodeURIComponent(lower)+'.shtml',read:async(url)=>{
   const html=await get(url,fetcher);
   if(!html.includes('class="ch_wd"'))return '';
   return plain([...html.matchAll(/<dd>\s*<p class="chapter-paragraph">([\s\S]*?)<\/p>\s*<\/dd>/g)].map(m=>m[1]).join(' ')).slice(0,4000);
  }},
  {name:'Wikipedia',url:'https://it.wikipedia.org/wiki/'+encodeURIComponent(word.replace(/ /g,'_')),read:async()=>{
   const data=JSON.parse(await get('https://it.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(word),fetcher));
   return data.type==='standard'?plain((data.description||'')+'. '+(data.extract||'')).slice(0,1000):'';
  }}
 ];
 return Promise.all(definitions.map(async source=>{try{const text=await source.read(source.url);return {name:source.name,url:source.url,text,available:!!text}}catch{return {name:source.name,url:source.url,text:'',available:false}}}));
}
export function assessSources(category,sources){
 const pattern=[/nome proprio(?: di persona)?(?: italiano)? (?:maschile|femminile)|nome (?:di persona|proprio di persona)/i,
 /\b(?:oggetto|strumento|utensile|dispositivo|apparecchio|contenitore|recipiente|indumento|calzatura|elettrodomestico|attrezzo|mobile|alimento|dolce|pezzo di legno|prodotto da forno)\b/i,
 /\b(?:comune italiano|comune (?:francese|tedesco|svizzero|spagnolo)|città|municipalità|centro abitato)\b/i,
 /\b(?:animale|mammifero|pipistrello|chirottero|uccello|insetto|rettile|pesce|anfibio|mollusco|crostaceo|marsupiale|coleottero|aracnide|dinosauro)\b/i][category];
 const evidence=sources.map(s=>({name:s.name,url:s.url,available:s.available,confirms:s.available&&pattern.test(s.text)}));
 // Due dizionari devono concordare; Wikipedia fornisce un riscontro aggiuntivo.
 const dictionaries=evidence.filter(s=>onlineDictionaries.includes(s.name)&&s.confirms);
 const accepted=dictionaries.length>=2 || ((category===0||category===2)&&evidence.some(s=>s.name==='Wikipedia'&&s.confirms)&&dictionaries.length>=1);
 return {accepted:accepted?true:null,sources:evidence};
}
export async function verifyWordOnline(word,category,fetcher=fetch){
 const key=category+':'+word.toLocaleLowerCase('it-IT');if(cache.has(key))return cache.get(key);if(pending.has(key))return pending.get(key);
 const task=lookupSources(word,fetcher).then(sources=>{
  const result=assessSources(category,sources);
  if(cache.size>=1000)cache.delete(cache.keys().next().value);
  if(sources.some(s=>s.available))cache.set(key,result);return result;
 }).finally(()=>pending.delete(key));
 pending.set(key,task);return task;
}
