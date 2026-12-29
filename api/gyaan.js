const MAX_MATERIAL = 20000;

function extractJson(text) {
  if (!text) return null;
  const cleaned = text.replace(/```(?:json)?/gi, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch (error) {
    return null;
  }
}

function validQuestions(data) {
  const qs = data && Array.isArray(data.questions) ? data.questions : null;
  if (!qs || qs.length !== 5) return null;
  const out = qs.map(function (q) {
    if (!q || typeof q.question !== 'string') return null;
    if (!Array.isArray(q.options) || q.options.length !== 4) return null;
    const options = q.options.map(function (o) { return String(o).trim(); });
    if (options.some(function (o) { return !o; })) return null;
    const answer = Number.isInteger(q.answer) ? q.answer : -1;
    if (answer < 0 || answer > 3) return null;
    return {
      question: q.question.trim(),
      options: options,
      answer: answer,
      explanation: q.explanation ? String(q.explanation).trim() : ''
    };
  });
  return out.every(Boolean) ? out : null;
}

function validPlan(data, days) {
  const rawDays = data && Array.isArray(data.days)
    ? data.days
    : (data && data.plan && Array.isArray(data.plan.days) ? data.plan.days : null);
  if (!rawDays || rawDays.length !== days) return null;
  const out = rawDays.map(function (d, i) {
    if (!d || typeof d.focus !== 'string') return null;
    const tasks = Array.isArray(d.tasks) ? d.tasks.map(function (t) { return String(t).trim(); }).filter(Boolean) : [];
    if (!tasks.length) return null;
    return {
      day: Number.isInteger(d.day) ? d.day : (i + 1),
      focus: d.focus.trim(),
      tasks: tasks.slice(0, 4),
      tip: d.tip ? String(d.tip).trim() : ''
    };
  });
  return out.every(Boolean) ? { days: out } : null;
}

async function callAI(system, user, jsonMode, maxTokens) {
  const apiKey = process.env.GROQ_API_KEY;
  const base = (process.env.AI_API_URL || 'https://api.groq.com/openai/v1').replace(/\/+$/, '');
  const model = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
  if (!apiKey) {
    return { ok: false, error: 'GROQ_API_KEY configured nahi hai', hint: 'Vercel Environment Variables mein GROQ_API_KEY add karein.' };
  }
  let response;
  try {
    response = await fetch(base + '/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + apiKey
      },
      body: JSON.stringify({
        model: model,
        temperature: 0.5,
        max_tokens: maxTokens || 800,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user }
        ],
        ...(jsonMode ? { response_format: { type: 'json_object' } } : {})
      })
    });
  } catch (error) {
    return { ok: false, error: 'Network error: ' + (error && error.message ? error.message : 'unknown') };
  }
  const text = await response.text().catch(function () { return ''; });
  if (!response.ok) {
    return { ok: false, error: 'AI API error ' + response.status, hint: text.slice(0, 200) };
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    return { ok: false, error: 'AI response parse nahi hua' };
  }
  const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!content) return { ok: false, error: 'AI se koi reply nahi mila' };
  return { ok: true, text: content };
}

function levelLabel(level) {
  if (level === 'easy') return 'Bacche jaisi aasaan - simple examples, easy words';
  if (level === 'detail') return 'Detail - deep explanation, examples aur caveats';
  return 'Normal - clear and moderate depth';
}

async function handleAsk(body) {
  const topic = String(body.topic || '').trim();
  const level = body.level || 'normal';
  if (!topic) return { ok: false, error: 'Topic required' };
  if (topic.length > 4000) return { ok: false, error: 'Topic bahut lamba hai' };
  const system = 'You are Gyaan Gurukul, a friendly teacher. Explain in simple Hinglish (Roman Hindi) using everyday examples. Keep it clear with short paragraphs or bullets. Do not invent uncertain facts; if unsure, say so. Level: ' + levelLabel(level);
  const result = await callAI(system, 'Topic: ' + topic + '\nExplain it for a curious learner.', false, 700);
  if (!result.ok) return result;
  return { ok: true, text: result.text };
}

async function handleQuiz(body) {
  const material = String(body.material || '').trim().slice(0, MAX_MATERIAL);
  if (!material) return { ok: false, error: 'Material required' };
  const system = 'You are a quiz generator. Return ONLY valid JSON matching {"questions":[{"question":"...","options":["...","...","...","..."],"answer":0,"explanation":"..."}]}. Exactly 5 questions, 4 options each, answer index 0-3, short explanation. Questions and explanations in simple Hinglish. No extra text.';
  const user = 'Study material:\n' + material + '\n\nGenerate 5 multiple-choice questions.';
  let result = await callAI(system, user, true, 1000);
  if (!result.ok) return result;
  let parsed = extractJson(result.text);
  let questions = validQuestions(parsed);
  if (!questions) {
    const retry = await callAI(system + ' Return valid JSON only.', user, true, 1000);
    if (!retry.ok) return retry;
    parsed = extractJson(retry.text);
    questions = validQuestions(parsed);
  }
  if (!questions) return { ok: false, error: 'Quiz generate nahi hua; dobara try karein.' };
  return { ok: true, questions: questions };
}

async function handleExplain(body) {
  const headline = String(body.headline || '').trim();
  if (!headline) return { ok: false, error: 'Headline required' };
  if (headline.length > 500) return { ok: false, error: 'Headline bahut lamba hai' };
  const system = 'You are a helpful teacher. Explain in simple Hinglish only the words and concepts present in the given headline. Do not add any new facts, events, numbers, or claims beyond the headline. Keep it short. End with: "Ye sirf headline par aadharit hai, poori khabar link par padhein."';
  const result = await callAI(system, 'Headline: ' + headline, false, 400);
  if (!result.ok) return result;
  return { ok: true, text: result.text };
}
async function handlePlan(body) {
  const goal = String(body.goal || '').trim();
  const days = Number(body.days);
  if (!goal) return { ok: false, error: 'Goal required' };
  if (!Number.isInteger(days) || days < 1 || days > 365) return { ok: false, error: 'Days 1 se 365 ke beech' };
  if (days > 31) return { ok: false, error: '30 din se lamba plan offline fallback se banega' };
  const system = 'You are a learning planner. Create a realistic day-wise plan. Return ONLY valid JSON matching {"days":[{"day":1,"focus":"...","tasks":["...","..."],"tip":"..."}]}. Exactly ' + days + ' days, practical tasks, in simple Hinglish. Keep every focus and tip under 8 words, and every task under 10 words. No extra text.';
  const user = 'Goal: ' + goal + '\nDays: ' + days + '\nCreate a day-wise plan.';
  const maxTokens = Math.min(4000, 700 + days * 140);
  const result = await callAI(system, user, true, maxTokens);
  if (!result.ok) return result;
  let parsed = extractJson(result.text);
  let plan = validPlan(parsed, days);
  if (!plan) {
    const retry = await callAI(system + ' Return valid JSON only, with exactly ' + days + ' day objects.', user, true, maxTokens);
    if (!retry.ok) return retry;
    parsed = extractJson(retry.text);
    plan = validPlan(parsed, days);
  }
  if (!plan) return { ok: false, error: 'Plan generate nahi hua; dobara try karein.' };
  return { ok: true, plan: plan };
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }
  const body = (req.body && typeof req.body === 'object') ? req.body : {};
  const mode = body.mode;
  let result;
  if (mode === 'ask') result = await handleAsk(body);
  else if (mode === 'explain') result = await handleExplain(body);
  else if (mode === 'quiz') result = await handleQuiz(body);
  else if (mode === 'plan') result = await handlePlan(body);
  else result = { ok: false, error: 'Unknown mode' };
  const status = result.ok ? 200 : (result.error === 'GROQ_API_KEY configured nahi hai' ? 503 : 400);
  res.status(status).json(result);
};
