import {interpret,normalize,letterPoints} from './dictionary.mjs';
export const key=value=>normalize(String(value||'')).replace(/[^A-Z]/g,'');
export function recognizable(original,corrected){
 const a=key(original),b=key(corrected);if(!a||!b||a[0]!==b[0]||a.length*3<b.length*2)return false;
 if(a===b||b.startsWith(a))return true;
 let row=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,row[j]+1,row[j-1]+(a[i-1]===b[j-1]?0:1));row=next}return row[b.length]<=Math.max(1,Math.floor(b.length/3));
}
export function spellingProposal(word,category){const original=normalize(word),match=interpret(original[0],category,original);return match?.corrected&&recognizable(word,match.word)?{word:match.word,corrected:true,completion:!!match.completion}:{word:String(word).trim(),corrected:false};}
export const points=letterPoints;
