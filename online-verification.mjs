// Servizi gratuiti: nessuna API Google a consumo, chiave o fallback a pagamento.
import {verifyCity} from './osm-verification.mjs';
import {verifyOpenWord} from './open-verification.mjs';
export {recognizable} from './word-tools.mjs';
export const onlineDictionaries=[];
export const verificationStatus=()=>({provider:'OpenStreetMap, Wikipedia e Wikidata',configured:true,freeOnly:true,cities:'OpenStreetMap',words:'Wikipedia e Wikidata',googleAutomatic:false});
export function researchLinks(word,category){
 const links=[{name:'Google · consultazione',url:'https://www.google.com/search?q='+encodeURIComponent(word+' '+['nome di persona','oggetto materiale','città','animale'][category])}];
 if(category===2)links.push({name:'Google Maps · consultazione',url:'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(word)},{name:'OpenStreetMap',url:'https://www.openstreetmap.org/search?query='+encodeURIComponent(word)});
 return links;
}
export async function verifyWordOnline(word,category,options={}){
 if(typeof word!=='string'||word.length>100||!Number.isInteger(category)||category<0||category>3)return {accepted:null,sources:[],summary:'Risposta non valida.'};
 const result=category===2?await verifyCity(word,options):await verifyOpenWord(word,category,options);
 return {...result,links:researchLinks(result.word||word,category)};
}
