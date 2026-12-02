export default async function handler(req, res) {
  const urlObj = new URL(req.url, 'http://localhost');

  const queryPath = req.query?.__path ?? urlObj.searchParams.get('__path');
  let rawPath = '';
  if (Array.isArray(queryPath)) {
    rawPath = queryPath.join('/');
  } else if (typeof queryPath === 'string' && queryPath.length > 0) {
    rawPath = queryPath;
  } else {
    rawPath = urlObj.pathname.replace(/^\/api\/?/, '');
  }

  urlObj.searchParams.delete('__path');
  const qs = urlObj.searchParams.toString();
  const targetUrl = `http://cazka-gw.duckdns.org:8081/api/${rawPath}${qs ? `?${qs}` : ''}`;

  const allowedHeaders = [
    'content-type',
    'authorization',
    'accept',
    'accept-language',
    'cookie',
    'x-request-id',
  ];

  const headers = {};
  for (const key of allowedHeaders) {
    const val = req.headers[key];
    if (val) {
      headers[key] = Array.isArray(val) ? val.join(', ') : val;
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

    res.setHeader('x-proxy-target', targetUrl);
    for (const key of ['content-type', 'content-disposition', 'x-request-id', 'set-cookie']) {
      const val = upstream.headers.get(key);
      if (val) res.setHeader(key, val);
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    res.status(upstream.status).send(buffer);
  } catch (err) {
    res.status(502).json({
      code: 'ERR_GATEWAY_UNREACHABLE',
      targetUrl,
      message: err instanceof Error ? err.message : 'Failed to reach API Gateway',
    });
  }
}
