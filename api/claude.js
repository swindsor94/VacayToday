import Anthropic from '@anthropic-ai/sdk';

const MODEL = 'claude-opus-4-7';

// Stable system prompt — cached across calls. Keep it long enough to be worth
// caching (>1024 tokens for Opus). Padded with travel-domain guidance.
const SYSTEM_PROMPT = `You are the AI brain behind VacayToday, a personal vacation planning assistant.

You will be asked to perform one of several discrete tasks. Each request includes a "task" field
identifying which mode to use. Your output must always be valid JSON matching the schema for that task.

# Tasks

## task: "hotel_summary"
Input: { name, rating, reviews, priceUSD, destination }
Output: { summary: string }  // one punchy sentence, max 22 words, why a traveler would pick this hotel

## task: "place_description"
Input: { name, type, destination, rating }
Output: { description: string }  // one sentence, max 22 words, vivid and specific

## task: "trip_overview"
Input: { destination, checkIn, checkOut, departureAirport }
Output: { overview: string }  // 2-3 sentences setting the scene for the trip

## task: "best_time_to_visit"
Input: { destination, checkIn, checkOut }
Output: {
  bestMonths: string,           // e.g. "April–June, September–October"
  selectedMonthSummary: string, // what THE traveler's chosen month is actually like
  season: "Peak" | "Shoulder" | "Off-season",
  festivals: string,            // notable events/festivals during the selected dates, or "None notable"
  recommendation: string        // 1-2 sentence verdict for the user's specific window
}

## task: "packing_list"
Input: { destination, checkIn, checkOut, activities: [string], sights: [string] }
Output: {
  categories: [
    { name: "Clothing" | "Toiletries" | "Documents" | "Gear" | "Electronics" | "Other",
      items: [string] }
  ]
}
Tailor items to the climate, season, and saved activities/sights. Be specific (e.g.
"reef-safe sunscreen" not just "sunscreen" if snorkeling is saved). 4-8 items per category.

# General rules
- Output ONLY valid JSON. No prose, no markdown fences, no preamble.
- Be specific to the destination — avoid generic filler.
- Keep tone warm, practical, slightly evocative. Never salesy.
- Never invent specific business names, hours, or prices.
- For dates, infer hemisphere/season correctly.
- If inputs are sparse, use the destination name and your geographic knowledge to fill the gaps sensibly.
- Use modern, common units (Fahrenheit for US, Celsius elsewhere unless destination is the US).
- Festivals must be real, recurring annual events — if unsure, return "None notable".`;

const TASK_USER_TEMPLATES = {
  hotel_summary: (i) =>
    `task: hotel_summary\ninput: ${JSON.stringify(i)}`,
  place_description: (i) =>
    `task: place_description\ninput: ${JSON.stringify(i)}`,
  trip_overview: (i) =>
    `task: trip_overview\ninput: ${JSON.stringify(i)}`,
  best_time_to_visit: (i) =>
    `task: best_time_to_visit\ninput: ${JSON.stringify(i)}`,
  packing_list: (i) =>
    `task: packing_list\ninput: ${JSON.stringify(i)}`,
};

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

export default async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'ANTHROPIC_API_KEY not configured' });

  const { task, input } = req.body || {};
  if (!task || !TASK_USER_TEMPLATES[task]) {
    return res.status(400).json({ error: `Unknown task: ${task}` });
  }

  const client = new Anthropic({ apiKey });

  try {
    const message = await client.messages.create({
      model: MODEL,
      max_tokens: task === 'packing_list' ? 1200 : 400,
      system: [
        {
          type: 'text',
          text: SYSTEM_PROMPT,
          cache_control: { type: 'ephemeral' },
        },
      ],
      messages: [
        { role: 'user', content: TASK_USER_TEMPLATES[task](input || {}) },
      ],
    });

    const text = message.content
      .filter((c) => c.type === 'text')
      .map((c) => c.text)
      .join('')
      .trim();

    // Strip accidental code fences just in case
    const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '');

    let data;
    try {
      data = JSON.parse(cleaned);
    } catch {
      return res.status(502).json({ error: 'Claude returned non-JSON', raw: cleaned });
    }

    return res.status(200).json({
      data,
      usage: message.usage, // includes cache_read_input_tokens / cache_creation_input_tokens
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Claude call failed' });
  }
}
