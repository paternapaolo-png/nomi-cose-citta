import {categoryExtras,geographicCities,italianCorrect,italianSuggestions,italianPrefixes,dictionaryInfo} from './italian.mjs';
export {dictionaryInfo};
import {objectRejection,tangibleObject} from './object-rules.mjs';
export {objectRejection};
// Lessici di categoria + vocabolario italiano Hunspell e regole ortografiche.
export const categories = ['Nomi', 'Cose', 'Città', 'Animali'];
export const alphabet = 'A B C D E F G H I L M N O P Q R S T U V Z'.split(' ');
export const dictionary = {
 A: [['Anna','Andrea','Alessandro','Alice'],['Anello','Armadio','Ago','Aquilone'],['Ancona','Aosta','Atene','Amsterdam'],['Ape','Aquila','Asino','Antilope']],
 B: [['Barbara','Bruno','Beatrice','Bianca'],['Bicchiere','Bottiglia','Borsa','Bussola','Brioche','Biscotto','Bagel','Badge','Blazer','Bikini'],['Bari','Bologna','Berlino','Brescia'],['Balena','Bue','Bradipo','Bisonte']],
 C: [['Carlo','Chiara','Claudio','Camilla'],['Casa','Cucchiaio','Cuscino','Candela','Croissant','Cornetto','Computer','Cocktail','Cracker','Crêpe'],['Como','Catania','Cagliari','Cremona'],['Cane','Cavallo','Cervo','Coccodrillo']],
 D: [['Davide','Daria','Diego','Daniela'],['Dado','Divano','Diario','Disco'],['Dublino','Dubai','Dakar','Domodossola'],['Delfino','Daino','Donnola','Dromedario']],
 E: [['Elena','Enrico','Elisa','Edoardo'],['Elastico','Evidenziatore','Etichetta','Enciclopedia'],['Empoli','Edimburgo','Enna','Eboli'],['Elefante','Ermellino','Echidna','Emù']],
 F: [['Francesco','Federica','Fabio','Filippo'],['Forchetta','Fazzoletto','Finestra','Filo'],['Firenze','Ferrara','Foggia','Frosinone'],['Foca','Farfalla','Falco','Fenicottero']],
 G: [['Giulia','Giovanni','Giorgio','Gaia'],['Gomma','Giornale','Guanto','Gessetto'],['Genova','Grosseto','Ginevra','Gorizia'],['Gatto','Giraffa','Gufo','Gorilla']],
 H: [['Hans','Helena','Hugo','Hassan'],['Hotel','Hamburger','Hard disk','Hoverboard'],['Helsinki','Hannover','Hanoi','Havana'],['Hamster','Husky','Hovawart','Harrier']],
 I: [['Ilaria','Ivan','Irene','Isabella','Iva'],['Imbuto','Interruttore','Insegna','Inchiostro'],['Imola','Isernia','Istanbul','Imperia'],['Ippopotamo','Istrice','Iguana','Impala']],
 L: [['Luca','Laura','Lorenzo','Lucia','Luigi','Luigino'],['Libro','Lampada','Lente','Lavagna','Laptop','Lima'],['Livorno','Londra','Lecce','Lucca','Lima'],['Leone','Lupo','Lepre','Lucertola','Lince']],
 M: [['Marco','Maria','Matteo','Martina'],['Matita','Martello','Mestolo','Molla','Mouse','Muffin'],['Milano','Modena','Madrid','Matera'],['Mucca','Maiale','Medusa','Marmotta']],
 N: [['Nicola','Nadia','Noemi','Nino'],['Nastro','Nave','Nodo','Noccioliera'],['Napoli','Novara','Nizza','Nairobi'],['Narvalo','Nutria','Nibbio','Natrice']],
 O: [['Olivia','Oscar','Omar','Ornella'],['Orologio','Ombrello','Occhiali','Otre'],['Oslo','Oristano','Orvieto','Ostuni'],['Orso','Oca','Ornitorinco','Orca']],
 P: [['Paolo','Paola','Pietro','Patrizia'],['Penna','Pettine','Piatto','Pallone'],['Palermo','Parigi','Pisa','Parma'],['Panda','Pecora','Pinguino','Pavone']],
 Q: [['Quinto','Quirino','Quintino','Quinzio'],['Quaderno','Quadro','Quadrante','Quotidiano'],['Quito','Quarto','Quarrata','Quimper'],['Quaglia','Quokka','Quetzal','Quoll']],
 R: [['Roberto','Rosa','Riccardo','Rita'],['Righello','Radio','Racchetta','Ruota','Rotolo'],['Roma','Rimini','Ravenna','Rieti'],['Rana','Riccio','Rinoceronte','Rondine']],
 S: [['Sara','Simone','Silvia','Stefano'],['Sedia','Scarpa','Specchio','Sapone','Smartphone','Skateboard','Sandwich','Scanner'],['Siena','Savona','Salerno','Sassari'],['Serpente','Scoiattolo','Squalo','Scimmia']],
 T: [['Tommaso','Teresa','Tiziano','Tania'],['Tavolo','Tazza','Tappeto','Telefono','Tablet','Toast','T-shirt'],['Torino','Trento','Trieste','Taranto'],['Tigre','Topo','Tartaruga','Tonno']],
 U: [['Ugo','Ursula','Umberto','Ubaldo'],['Uncino','Uniforme','Ukulele','Urna'],['Udine','Urbino','Utrecht','Uppsala'],['Upupa','Uistitì','Urial','Urocione']],
 V: [['Valentina','Vincenzo','Viola','Vittorio','Veronica'],['Vaso','Valigia','Ventaglio','Vite','Vela'],['Venezia','Verona','Varese','Vicenza'],['Volpe','Vespa','Vipera','Vombato','Velociraptor']],
 Z: [['Zoe','Zeno','Zaira','Zaccaria'],['Zaino','Zappa','Zerbino','Zanzariera'],['Zurigo','Zagabria','Zagarolo','Zocca'],['Zebra','Zanzara','Zibetto','Zebù']]
};
export const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘ʼʻ]/g,"'").replace(/[‐‑–—]/g,'-').trim().toUpperCase().replace(/\s+/g,' ');
const added=Object.fromEntries(alphabet.map(letter=>[letter,dictionary[letter].map(list=>new Set(list.map(normalize)))]));
for(let category=0;category<4;category++)for(const word of categoryExtras[category]){
 const letter=normalize(word).charAt(0);if(!dictionary[letter])continue;
 const key=normalize(word);if(!added[letter][category].has(key)){dictionary[letter][category].push(word);added[letter][category].add(key);}
}
// Mantieni stabili le correzioni già riconoscibili; il catalogo mondiale amplia
// prima di tutto le corrispondenze esatte senza moltiplicare correzioni ambigue.
const preferredCities=Object.fromEntries(alphabet.map(letter=>[letter,dictionary[letter][2].slice()]));
export const legacyCities=preferredCities;
for(const word of geographicCities){const letter=normalize(word)[0];if(!dictionary[letter])continue;const key=normalize(word);if(!added[letter][2].has(key)){dictionary[letter][2].push(word);added[letter][2].add(key);}}
export const letterPoints = value => (normalize(value).match(/[A-Z]/g) || []).length;
export function known(letter, category, word) { return (dictionary[letter]?.[category] || []).some(w => normalize(w) === normalize(word)); }

// Sono ammessi 1-2 caratteri mancanti, oppure un singolo scambio di lettere vicine.
// Le corrispondenze ambigue restano da revisionare: non si sceglie una parola a caso.
export function interpret(letter, category, value) {
 const original = normalize(value);
 if (!original || (category===1 && objectRejection(original))) return null;
 if(category===2&&['MILA','MILAN'].includes(original))return {word:'Milano',corrected:true,completion:true};
 const words = (dictionary[letter]?.[category] || []).filter(w=>category!==1 || !objectRejection(w));
 const exact = words.find(w => normalize(w) === original);
 if (exact) return {word:exact, corrected:false};
 if(category===0 && original==='LUIGINI')return {word:'Luigino',corrected:true};
 if(category===2 && original==='MILA')return {word:'Milano',corrected:true,completion:true};
 // Un nome geografico omonimo non cancella un significato materiale italiano:
 // Metro può essere sia una città sia lo strumento per misurare.
 if(category===1 && tangibleObject(original) && italianCorrect(original.toLocaleLowerCase('it-IT')))return {word:title(original),corrected:false,source:'hunspell'};
 const correctionWords=category===2?preferredCities[letter]||[]:words;
 const prefixes=correctionWords.filter(w=>normalize(w).startsWith(original));
 if(original.length>=2 && prefixes.length){
  if(prefixes.length===1 && letterPoints(original)*3>=letterPoints(prefixes[0])*2)return {word:prefixes[0],corrected:true,completion:true};
  return null;
 }
 if (original.length < 3 || !/^[A-Z '\-]+$/.test(original)) return null;
 const compact = original.replace(/[ '\-]/g,'');
 const candidates = correctionWords.filter(word => {
  const target = normalize(word).replace(/[ '\-]/g,'');
  const missing = target.length-compact.length;
  if (missing > 0 && missing <= 2 && (missing === 1 || compact.length >= 4) && missing / target.length <= 1/3) {
   let index=0;
   for (const char of target) if (char === compact[index]) index++;
   if (index === compact.length) return true;
  }
  if (compact.length === target.length && compact.length >= 4) {
   const mismatch=[];
   for(let i=0;i<compact.length;i++) if(compact[i]!==target[i])mismatch.push(i);
   return mismatch.length===1 || (mismatch.length===2 && mismatch[1]===mismatch[0]+1 && compact[mismatch[0]]===target[mismatch[1]] && compact[mismatch[1]]===target[mismatch[0]]);
  }
  return false;
 });
 if(candidates.length===1)return {word:candidates[0],corrected:true};
 if(category===1 && candidates.length===0)return interpretItalianObject(letter,original);
 return null;
}
function title(word){return word.charAt(0).toLocaleUpperCase('it-IT')+word.slice(1).toLocaleLowerCase('it-IT')}
function otherCategory(letter,category,word){return dictionary[letter]?.some((list,c)=>c!==category&&list.some(w=>normalize(w)===word))}
function distance(a,b){
 const rows=Array.from({length:a.length+1},(_,i)=>[i]);for(let j=0;j<=b.length;j++)rows[0][j]=j;
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)rows[i][j]=Math.min(rows[i-1][j]+1,rows[i][j-1]+1,rows[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
 return rows[a.length][b.length];
}
function interpretItalianObject(letter,original){
 const valid=w=>tangibleObject(w)&&normalize(w).startsWith(letter)&&italianCorrect(w.toLocaleLowerCase('it-IT'));
 const prefixes=[...new Map(italianPrefixes(original).filter(w=>normalize(w).startsWith(original)&&letterPoints(original)*3>=letterPoints(w)*2&&valid(w)).map(w=>[normalize(w),w])).values()];
 if(prefixes.length===1)return {word:title(prefixes[0]),corrected:true,completion:true,source:'hunspell'};
 if(original.length<4)return null;
 const suggestions=italianSuggestions(original.toLocaleLowerCase('it-IT')).filter(valid).map(word=>({word,dist:distance(original,normalize(word))})).filter(s=>s.dist<=(original.length>=7?2:1));
 if(!suggestions.length)return null;const best=Math.min(...suggestions.map(s=>s.dist)),matches=suggestions.filter(s=>s.dist===best);
 return matches.length===1?{word:title(matches[0].word),corrected:true,source:'hunspell'}:null;
}
export function incompletePrefix(letter,category,value){
 const original=normalize(value);
 if(!original || (category===1 && objectRejection(original)) || known(letter,category,original))return false;
 const words=category===1?[...(dictionary[letter]?.[category]||[]),...italianPrefixes(original)]:(dictionary[letter]?.[category]||[]);
 return words.some(word=>normalize(word).startsWith(original) && letterPoints(original)*3<letterPoints(word)*2);
}
