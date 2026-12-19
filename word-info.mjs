// Solo testo e URL HTTPS da Wikipedia; nessun HTML esterno entra nell'app.
const cache = new Map();
const safeUrl = (value, hosts) => {
    try { const u = new URL(value); return u.protocol === 'https:' && hosts.includes(u.hostname) ? u.href : null; }
    catch { return null; }
};
export async function wordInfo(word, fetcher = fetch) {
    const title = String(word || '').trim().slice(0, 100);
    if (!title) return {available:false};
    if (cache.has(title)) return cache.get(title);
    try {
        const response = await fetcher('https://it.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title), {
            signal:AbortSignal.timeout(7000), headers:{'User-Agent':'NomiCoseCitta/0.9 (educational word details)'}
        });
        if (!response.ok) return {available:false};
        const data = await response.json();
        if (data.type !== 'standard' || !data.extract) return {available:false};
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
        cache.set(title,result); return result;
    } catch { return {available:false}; }
}
