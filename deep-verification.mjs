import {verifyWordOnline,researchLinks} from './online-verification.mjs';
export {researchLinks};
// Ogni contestazione forza una ricerca nuova.
export const verifyContestedWord=(word,category)=>verifyWordOnline(word,category,{fresh:true});
