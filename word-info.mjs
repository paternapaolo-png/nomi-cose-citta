// Solo testo e URL HTTPS da Wikipedia; nessun HTML esterno entra nell'app.
const cache = new Map();
const safeUrl = (value, hosts) => {
    try { const u = new URL(value); return u.protocol === 'https:' && hosts.includes(u.hostname) ? u.href : null; }
    catch { return null; }
};
export async function wordInfo(word, fetcher = fetch, {sources=[]} = {}) {
    let title = String(word || '').trim().slice(0, 100);
    const confirmed=sources.filter(s=>s.confirms),wiki=confirmed.find(s=>s.name==='Wikipedia'),entity=confirmed.find(s=>s.name==='Wikidata');
    const cacheKey=title+':'+(wiki?.url||entity?.url||'');
    const signal=AbortSignal.timeout(7000);
    const fallback=entity?.description?{available:true,title,description:entity.description,source:entity.url,sourceName:'Wikidata',image:null}:null;
    if (!title) return {available:false};
    if (cache.has(cacheKey)) return cache.get(cacheKey);
    try {
        if(wiki?.url?.startsWith('https://it.wikipedia.org/wiki/'))title=decodeURIComponent(new URL(wiki.url).pathname.slice('/wiki/'.length));
        else if(entity?.url){
            const id=new URL(entity.url).pathname.split('/').pop();
            if(/^Q\d+$/.test(id)){const response=await fetcher('https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=sitelinks&ids='+id,{signal,headers:{'User-Agent':'NomiCoseCitta/0.18 (https://github.com/paternapaolo-png/nomi-cose-citta)'}});
            if(!response.ok)return fallback||{available:false};const entityData=await response.json();const page=entityData.entities?.[id]?.sitelinks?.itwiki?.title;if(!page)return fallback||{available:false};title=page;}
        }
        const response = await fetcher('https://it.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title), {
            signal, headers:{'User-Agent':'NomiCoseCitta/0.9 (educational word details)'}
        });
        if (!response.ok) return fallback||{available:false};
        const data = await response.json();
        if (data.type !== 'standard' || !data.extract) return fallback||{available:false};
        const source = safeUrl(data.content_urls?.desktop?.page, ['it.wikipedia.org']);
        if (!source) return {available:false};
        const description = data.extract.length > 360 ? data.extract.slice(0,357) + '…' : data.extract;
        const image = safeUrl(data.thumbnail?.source, ['upload.wikimedia.org','thumb.wikimedia.org']);
        const original = safeUrl(data.originalimage?.source, ['upload.wikimedia.org']);
        let imageSource = null;
        if (original) {
            const name = decodeURIComponent(new URL(original).pathname.split('/').pop());
            imageSource = 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(name);
        }
        const result = {available:true,title:String(data.title).slice(0,150),description,source,image,imageSource};
        if (cache.size >= 300) cache.delete(cache.keys().next().value);
        cache.set(cacheKey,result); return result;
    } catch { return fallback||{available:false}; }
}
