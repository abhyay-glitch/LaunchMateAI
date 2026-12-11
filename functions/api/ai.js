export async function onRequestPost({ request, env }) {
  const cors = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
  const reply = (body, status=200) => new Response(JSON.stringify(body), { status, headers: cors });
  try {
    const auth = request.headers.get('Authorization') || '';
    if (!auth.startsWith('Bearer ')) return reply({ error: 'Please sign in first.' }, 401);
    if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return reply({ error: 'Server authentication is not configured.' }, 503);
    const verify = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: auth } });
    if (!verify.ok) return reply({ error: 'Your session is invalid or expired. Please sign in again.' }, 401);
    const user = await verify.json();
    const body = await request.json();
    const kind = body.kind === 'content' ? 'content' : body.kind === 'reply' ? 'reply' : null;
    const input = typeof body.input === 'string' ? body.input.trim().slice(0, 6000) : '';
    if (!kind || !input) return reply({ error: 'A valid task and input are required.' }, 400);
    if (!env.AI_API_URL || !env.AI_API_KEY || !env.AI_MODEL) return reply({ error: 'AI provider is not configured yet. Add AI_API_URL, AI_API_KEY, and AI_MODEL as Cloudflare Pages secrets/variables.' }, 503);
    const system = kind === 'reply'
      ? `You write helpful draft replies for a small business. Use the requested tone: ${String(body.tone || 'Friendly and professional').slice(0,80)}. Use only facts provided in the user's input. If information is missing, say the business should confirm it; never invent availability, prices, delivery dates, policies, or promises. Output only the draft reply.`
      : `You are a business content writing assistant. Create a ${String(body.contentType || 'social media caption').slice(0,100)} based on the user's brief. Do not invent factual claims, prices, guarantees, or product features. Output polished draft content only.`;
    const ai = await fetch(env.AI_API_URL, { method: 'POST', headers: { 'Authorization': `Bearer ${env.AI_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: env.AI_MODEL, messages: [{ role: 'system', content: system }, { role: 'user', content: input }], temperature: 0.6, max_tokens: 700 }) });
    const data = await ai.json().catch(() => ({}));
    if (!ai.ok) return reply({ error: data.error?.message || 'The AI provider could not complete the request.' }, 502);
    const output = data.choices?.[0]?.message?.content?.trim();
    if (!output) return reply({ error: 'The AI provider returned an empty response.' }, 502);
    return reply({ output, user_id: user.id });
  } catch (e) { return reply({ error: 'Unexpected server error. Please try again.' }, 500); }
}
