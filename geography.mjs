import {readFileSync} from 'node:fs';
const data=JSON.parse(readFileSync(new URL('./citta-mondo.json',import.meta.url),'utf8'));
const key=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘ʼʻ]/g,"'").replace(/[‐‑–—]/g,'-').trim().toUpperCase().replace(/\s+/g,' ');
const index=new Map();
for(const record of data.records)for(const name of record[2])if(!index.has(key(name)))index.set(key(name),record);
export const geographicCities=[...index.values()].length?[...index.keys()].map(k=>index.get(k)[2].find(n=>key(n)===k)):[];
export const geographyInfo={places:data.records.length,names:index.size,acquiredAt:data.acquiredAt,source:'GeoNames e Wikidata'};
export function cityEvidence(word){
 const record=index.get(key(word));if(!record)return [];
 const sources=[{name:'GeoNames',url:'https://www.geonames.org/'+record[0]+'/',available:true,confirms:true}];
 if(record[3])sources.push({name:'Wikidata',url:record[3],available:true,confirms:true});
 return sources;
}
