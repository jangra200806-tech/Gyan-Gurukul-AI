function decodeEntities(text) {
  return String(text || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<!\[CDATA\[(.*?)\]\]>/g, '$1');
}

function isHttps(url) {
  return /^https:\/\//i.test(String(url || '').trim());
}

function formatDate(value) {
  try {
    const d = new Date(value);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch (e) {
    return '';
  }
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }
  const url = 'https://news.google.com/rss/search?q=artificial+intelligence+when:7d&hl=en-IN&gl=IN&ceid=IN:en';
  let xml = '';
  try {
    const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    xml = await response.text();
  } catch (error) {
    res.status(502).json({ ok: false, error: 'Feed load nahi hua' });
    return;
  }
  const items = [];
  const itemRegex = /<item[\s\S]*?<\/item>/g;
  let match;
  while ((match = itemRegex.exec(xml)) !== null && items.length < 8) {
    const block = match[0];
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
    const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/);
    const pubMatch = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
    const sourceMatch = block.match(/<source[^>]*>([\s\S]*?)<\/source>/);
    const title = decodeEntities(titleMatch ? titleMatch[1].trim() : '');
    const link = (linkMatch ? linkMatch[1].trim() : '').trim();
    const source = decodeEntities(sourceMatch ? sourceMatch[1].trim() : 'Google News');
    const date = formatDate(pubMatch ? pubMatch[1].trim() : '');
    if (title && isHttps(link)) {
      items.push({ title: title, link: link, source: source, date: date });
    }
  }
  res.status(200).json({ ok: true, items: items });
};
