import {readFileSync} from 'node:fs';
// Significati materiali verificati prevalgono su classificazioni incomplete del lessico.
// Rotolo: carta, stoffa o pellicola avvolta; De Mauro, voce «rotolo», senso 1a.
const physicalOverrides=new Set(['metro','centimetro','micrometro','rotolo','rotoli']);
const meanings=JSON.parse(readFileSync(new URL('./data/oggetti-wordnet.json',import.meta.url),'utf8'));
// Unità prive di un significato comune come oggetto. Non usare il suffisso
// «-metro»: termometro e manometro sono strumenti, quindi Cose valide.
// Metro, centimetro e micrometro possono indicare anche strumenti fisici.
const units = new Set(`nanometro nanometri picometro picometri femtometro femtometri
attometro attometri zeptometro zeptometri yoctometro yoctometri
chilometro chilometri kilometro kilometri ettometro ettometri decametro decametri
millimetro millimetri decimetro decimetri micron millimicron
angstrom ångström grammo grammi chilogrammo chilogrammi kilogrammo kilogrammi
milligrammo milligrammi microgrammo microgrammi nanogrammo nanogrammi
ettogrammo ettogrammi decagrammo decagrammi decigrammo decigrammi
centigrammo centigrammi tonnellata tonnellate quintale quintali
litro litri millilitro millilitri centilitro centilitri decilitro decilitri
ettolitro ettolitri nanolitro nanolitri microlitro microlitri
secondo secondi millisecondo millisecondi microsecondo microsecondi
nanosecondo nanosecondi picosecondo picosecondi minuto minuti ora ore
hertz kilohertz megahertz gigahertz terahertz
watt kilowatt megawatt gigawatt milliwatt volt kilovolt millivolt
ampere milliampere microampere ohm kiloohm megaohm joule kilojoule
newton kilonewton pascal kilopascal megapascal ettopascal
kelvin coulomb farad microfarad nanofarad picofarad henry weber
becquerel gray sievert lumen lux candela-metro radiante radianti
steradiante steradianti caloria calorie chilocaloria chilocalorie
kilocaloria kilocalorie elettronvolt erg poise stokes bar millibar
atmosfera atmosfere torr ettaro ettari acro acri
byte kilobyte megabyte gigabyte terabyte petabyte bit kilobit megabit gigabit`.split(/\s+/));
// Anche gli aggettivi delle misure non indicano oggetti.
for (const stem of ['nanometric','picometric','femtometric','chilometric','kilometric','millimetric'])
    for (const ending of ['o','a','i','he']) units.add(stem+ending);
const key = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLocaleLowerCase('it-IT').replace(/\s+/g,' ');
export function objectRejection(value) {
    const word = key(value);if(physicalOverrides.has(word))return null;
    // Un'unità troncata non deve essere corretta in un'altra parola e accettata.
    const unitPrefix = word.length >= 6 && [...units].some(unit => unit.startsWith(word) && word.length*3 >= unit.length*2);
    if(units.has(word) || unitPrefix)return 'Unità di misura: non è un oggetto.';
    if(meanings[word]===false)return 'Non indica un oggetto materiale che si può toccare.';
    return null;
}

export function tangibleObject(value){
 const word=key(value);if(physicalOverrides.has(word))return true;if(objectRejection(word))return false;
 if(meanings[word]===true)return true;
 // Forme flesse italiane: la correttezza ortografica viene controllata a parte.
 const bases=word.endsWith('i')?[word.slice(0,-1)+'o',word.slice(0,-1)+'e']:word.endsWith('e')?[word.slice(0,-1)+'a']:[];
 return bases.some(base=>meanings[base]===true);
}
