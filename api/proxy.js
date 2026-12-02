export default async function handler(req, res) {
  const urlObj = new URL(req.url, 'http://localhost');
  const rawPath = urlObj.searchParams.get('__path') || '';
  urlObj.searchParams.delete('__path');
  const qs = urlObj.searchParams.toString();

  const targetUrl = `http://cazka-gw.duckdns.org:8081/api/${rawPath}${qs ? `?${qs}` : ''}`;

  const blockedHeaders = new Set([
    'host',
    'connection',
    'content-length',
    'origin',
    'referer',
  ]);

  const headers = {};
  for (const [key, value] of Object.entries(req.headers)) {
    const lower = key.toLowerCase();
    if (
      !blockedHeaders.has(lower) &&
      !lower.startsWith('sec-') &&
      !lower.startsWith('x-vercel-') &&
      !lower.startsWith('x-forwarded-') &&
      value
    ) {
      headers[key] = Array.isArray(value) ? value.join(', ') : value;
    }
  }

  let body;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    if (req.body !== undefined) {
      body = typeof req.body === 'string' || Buffer.isBuffer(req.body)
        ? req.body
        : JSON.stringify(req.body);
    } else {
      const chunks = [];
      for await (const chunk of req) {
        chunks.push(chunk);
      }
      if (chunks.length > 0) {
        body = Buffer.concat(chunks);
      }
    }
  }

  try {
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body,
    });

    for (const key of ['content-type', 'content-disposition', 'x-request-id', 'set-cookie']) {
      const val = upstream.headers.get(key);
      if (val) res.setHeader(key, val);
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    res.status(upstream.status).send(buffer);
  } catch (err) {
    res.status(502).json({
      code: 'ERR_GATEWAY_UNREACHABLE',
      message: err instanceof Error ? err.message : 'Failed to reach API Gateway',
    });
  }
}
