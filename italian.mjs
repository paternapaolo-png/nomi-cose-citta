import italianDictionary from 'dictionary-it';
import {loadModule} from 'hunspell-asm';
import {readFileSync} from 'node:fs';
import {geographicCities,geographyInfo} from './geography.mjs';
export {geographicCities};

const factory=await loadModule();
const aff=factory.mountBuffer(italianDictionary.aff,'italiano.aff');
const dic=factory.mountBuffer(italianDictionary.dic,'italiano.dic');
const engine=factory.create(aff,dic);
const read=name=>JSON.parse(readFileSync(new URL('./'+name,import.meta.url),'utf8'));
export const categoryExtras=[read('nomi.json'),[],read('citta.json'),read('animali.json')];
const normalize=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase().replace(/\s+/g,' ');
const roots=new Map();
for(const line of italianDictionary.dic.toString('utf8').split(/\r?\n/).slice(1)){
 const word=line.split('/')[0].split('\t')[0].trim();
 if(!/^[\p{L}][\p{L}'’ -]*$/u.test(word))continue;
 const prefix=normalize(word).slice(0,2);if(!roots.has(prefix))roots.set(prefix,[]);roots.get(prefix).push(word);
}
const spellingCache=new Map();
export function italianCorrect(word){
 const key=String(word).trim();if(spellingCache.has(key))return spellingCache.get(key);
 const valid=engine.spell(key)||engine.spell(key.toLocaleLowerCase('it-IT'));
 if(spellingCache.size>10000)spellingCache.clear();spellingCache.set(key,valid);return valid;
}
export function italianSuggestions(word){return engine.suggest(String(word).trim()).slice(0,16)}
export function italianPrefixes(word){return roots.get(normalize(word).slice(0,2))||[]}
export const dictionaryInfo={name:'Hunspell italiano',baseEntries:Number(italianDictionary.dic.toString('utf8').split('\n')[0]),version:'dictionary-it 2.0.0',names:categoryExtras[0].length,cities:new Set([...categoryExtras[2],...geographicCities].map(normalize)).size,animals:categoryExtras[3].length,geography:geographyInfo};
