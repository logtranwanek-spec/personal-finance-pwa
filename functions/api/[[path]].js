const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycby3qakCUBEx9ahyboGhzJkYdQaFkH4YDYS-1MEIbaVI8mTlyv-SHFVTjq-pcVttlvi7iQ/exec";

function reply(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    }
  });
}

export async function onRequest({ request }) {
  try {
    const u = new URL(request.url);

    if (u.pathname !== '/api/rpc')
      return reply({error: 'Not found'}, 404);

    if (request.method !== 'POST')
      return reply({error: 'Method not allowed'}, 405);

    if (request.headers.get('Origin') !== u.origin)
      return reply({error: 'Invalid origin'}, 403);

    const raw = await request.text();

    if (raw.length > 500000)
      return reply({error: 'Request too large'}, 413);

    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return reply({error: 'Invalid JSON'}, 400);
    }

    if (!body ||
        !['getData','saveRecord','deleteRecord',
          'saveBudgetVerified'].includes(body.method) ||
        !Array.isArray(body.args))
      return reply({error: 'Invalid method'}, 400);

    const upstream = await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        method: body.method,
        args: body.args
      }),
      redirect: 'follow'
    });

    if (!upstream.ok)
      return reply({error: 'Google API unavailable'}, 502);

    let result;
    try {
      result = await upstream.json();
    } catch {
      return reply({error: 'Google API không trả JSON'}, 502);
    }

    if (!result || typeof result.ok !== 'boolean')
      return reply({error: 'Invalid upstream response'}, 502);

    return reply(result, result.ok ? 200 : 422);

  } catch {
    return reply({error: 'Lỗi kết nối máy chủ'}, 502);
  }
}
