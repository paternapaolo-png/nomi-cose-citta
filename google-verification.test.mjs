import test from 'node:test';
import assert from 'node:assert/strict';
import {assessCity,createCityVerifier} from './osm-verification.mjs';
import {createOpenWordVerifier,assessDescription} from './open-verification.mjs';
import {recognizable,points} from './word-tools.mjs';
import {verificationStatus} from './online-verification.mjs';
import {wordInfo} from './word-info.mjs';
const city=(name,extra={})=>({name,category:'place',type:'city',addresstype:'city',osm_type:'node',osm_id:123,namedetails:{name},...extra});
test('OSM accetta nomi esatti e italiani di centri abitati, non negozi o strade omonime',()=>{
 assert.equal(assessCity('Damasco',[city('دمشق',{namedetails:{'name:it':'Damasco'}})]).accepted,true);
 for(const row of [city('Verona',{category:'amenity',type:'restaurant'}),city('Verona',{category:'highway',type:'road'}),city('Verina')])assert.equal(assessCity('Verona',[row]).accepted,null);
 assert.equal(assessCity('Verona',[]).accepted,null);
});
test('OSM usa una coda globale al verificatore, intervallo minimo e cache anche nelle revisioni',async()=>{
 const starts=[];const verify=createCityVerifier({fetcher:async(url,options)=>{starts.push(Date.now());assert.match(options.headers['User-Agent'],/NomiCoseCitta/);const q=new URL(url).searchParams;assert.equal(q.get('q'),null);return {ok:true,json:async()=>[city(q.get('city'))]}}});
 await Promise.all([verify('Damasco'),verify('Verona')]);assert.ok(starts[1]-starts[0]>=1000);await verify('Damasco',{fresh:true});assert.equal(starts.length,2);
});
test('OSM: Mila diventa Milano, Mil non è corretto in Milano; punti sulle lettere scritte',async()=>{
 const verify=createCityVerifier({intervalMs:0,fetcher:async()=>({ok:true,json:async()=>[city('Milano')]})});
 const result=await verify('Mila');assert.equal(result.accepted,true);assert.equal(result.word,'Milano');assert.equal(result.corrected,true);assert.equal(points('Mila'),4);assert.equal((await verify('Mil')).accepted,null);
 assert.equal(recognizable('Mila','Milano'),true);assert.equal(recognizable('Mil','Milano'),false);
});
test('fonte assente e rete interrotta lasciano un dubbio, non un rifiuto inventato',async()=>{
 const verify=createCityVerifier({fetcher:async()=>{throw Error('offline')}});assert.equal((await verify('Verona')).accepted,null);
 const words=createOpenWordVerifier({fetcher:async()=>{throw Error('offline')}});assert.equal((await words('Norberto',0)).accepted,null);
});
test('Wikipedia e Wikidata riconoscono prenomi, strumenti e animali anche con descrizione inglese',()=>{
 for(const[c,desc]of [[0,'prenome maschile'],[0,'nome proprio maschile italiano'],[1,'tool used to measure distances'],[1,'contenitore per i rifiuti'],[3,'specie di pipistrello']])assert.equal(assessDescription(c,desc),true);
 assert.equal(assessDescription(1,'oggetto matematico'),false);assert.equal(assessDescription(1,'unità di misura della lunghezza'),false);
});
test('Luigini corretto in Luigino richiede un riscontro sul nome, non solo il catalogo interno',async()=>{
 const verify=createOpenWordVerifier({fetcher:async(url)=>({ok:true,json:async()=>url.includes('wbsearchentities')?{search:[{id:'Q123',label:'Luigino',description:'prenome maschile'}]}:{type:'disambiguation'}})});
 const r=await verify('Luigini',0);assert.equal(r.word,'Luigino');assert.equal(r.accepted,true);assert.equal(r.corrected,true);assert.equal(points('Luigini'),7);assert.equal(r.sources.find(s=>s.confirms).name,'Wikidata');
});
test('Nanometro è escluso da Cose; Metro può avere un significato fisico',async()=>{
 const verify=createOpenWordVerifier({fetcher:async(url)=>({ok:true,json:async()=>url.includes('wbsearchentities')?{search:[{id:'Q104555',label:'Metro',description:'tool used to measure distances'}]}:{type:'disambiguation'}})});
 assert.equal((await verify('Nanometro',1)).accepted,false);assert.equal((await verify('Metro',1)).accepted,true);
});
test('il fumetto usa la pagina del significato verificato, evitando Metro come unità',async()=>{
 const urls=[];const r=await wordInfo('Metro',async url=>{urls.push(url);return {ok:true,json:async()=>url.includes('wbgetentities')?{entities:{Q104555:{sitelinks:{itwiki:{title:'Righello'}}}}}:{type:'standard',title:'Righello',extract:'Strumento per misurare e tracciare linee.',content_urls:{desktop:{page:'https://it.wikipedia.org/wiki/Righello'}}}}},{sources:[{name:'Wikidata',confirms:true,url:'https://www.wikidata.org/wiki/Q104555',description:'tool used to measure distances'}]});
 assert.equal(r.available,true);assert.equal(r.title,'Righello');assert.ok(urls[1].endsWith('/Righello'));
});
test('nessuna API Google a consumo viene dichiarata attiva',()=>{const s=verificationStatus();assert.equal(s.freeOnly,true);assert.equal(s.googleAutomatic,false);assert.equal(s.cities,'OpenStreetMap');assert.equal(s.words,'Wikipedia e Wikidata')});
