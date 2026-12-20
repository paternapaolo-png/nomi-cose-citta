import {verifyWordOnline,researchLinks} from './online-verification.mjs';
export {researchLinks};
// Ogni contestazione forza una verifica con le fonti gratuite; le ricerche OSM rispettano la cache.
export const verifyContestedWord=(word,category)=>verifyWordOnline(word,category,{fresh:true});
