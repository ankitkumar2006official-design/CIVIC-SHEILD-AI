import { z } from 'zod';
import { env } from '../config/env.js';
import { INCIDENT_CATEGORIES, SEVERITY_LEVELS } from '../models/Incident.js';

const aiClassificationSchema = z.object({
  category: z.enum(INCIDENT_CATEGORIES),
  severity: z.enum(SEVERITY_LEVELS),
  confidence: z.number().min(0).max(1),
  summary: z.string().min(5).max(400),
  translatedSummary: z.string().max(400).optional().default(''),
  detectedLanguage: z.enum(['en', 'hi', 'hinglish', 'mixed']).optional().default('en'),
  assistanceRequired: z.array(z.string().max(100)).max(6).default([]),
  keywords: z.array(z.string().max(50)).max(10).default([]),
  explanation: z.string().max(400).optional().default(''),
  missingInfo: z.array(z.string().max(120)).max(5).optional().default([]),
  verificationPriority: z.enum(['Urgent', 'High', 'Standard', 'Low']).optional().default('Standard'),
  recommendedSkills: z.array(z.string().max(60)).max(5).optional().default([]),
  requiresHumanVerification: z.boolean().default(true),
});

const aiDuplicateComparisonSchema = z.object({
  matches: z.array(
    z.object({
      reportId: z.string(),
      similarityScore: z.number().min(0).max(1),
      reason: z.string().max(240),
    })
  ),
});

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';

const hasGroqKey = () => Boolean(env.GROQ_API_KEY && env.GROQ_API_KEY.trim().length > 10);

const VISION_CAPABLE_HINT = /vision|llava|llama-4-scout|llama-4-maverick|pixtral/i;
const isVisionModel = () => VISION_CAPABLE_HINT.test(env.GROQ_MODEL || '');

const detectLanguageHeuristic = (text) => {
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  const hasLatin = /[a-zA-Z]{2,}/.test(text);
  if (hasDevanagari && hasLatin) return 'mixed';
  if (hasDevanagari) return 'hi';
  const hinglishTerms = /\b(paani|pani|baarish|barish|sadak|raasta|band|ped|gir|gaya|gayi|aag|dhua|ghayal|behosh|bahut|zyada|madad|jaldi|ghar|neeche|bahar|bhai|log|phase|fanse|gaadi)\b/i;
  if (hinglishTerms.test(text)) return 'hinglish';
  return 'en';
};

const callGroqChat = async ({ messages, temperature = 0.2, jsonMode = false, maxTokens = 1500 }) => {
  if (!hasGroqKey()) {
    throw new Error('GROQ_API_KEY_MISSING');
  }

  const sendRequest = async (useJsonFormat) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const body = {
        model: env.GROQ_MODEL,
        messages,
        temperature,
        max_tokens: maxTokens,
      };
      if (useJsonFormat) {
        body.response_format = { type: 'json_object' };
      }

      const response = await fetch(GROQ_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.GROQ_API_KEY}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        const err = new Error(`Groq API error (${response.status}): ${errText.slice(0, 260)}`);
        err.status = response.status;
        err.body = errText;
        throw err;
      }

      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content;
      if (!content) {
        throw new Error('Groq returned empty response');
      }
      return content;
    } finally {
      clearTimeout(timeout);
    }
  };

  try {
    return await sendRequest(jsonMode);
  } catch (err) {
    // Reasoning models can occasionally fail Groq's strict server-side JSON validator
    // on multilingual text; retry once without response_format and validate via Zod locally.
    if (jsonMode && err.status === 400 && String(err.body || '').includes('json_validate_failed')) {
      console.warn('[AI] Retrying Groq request without strict json_object response_format...');
      return await sendRequest(false);
    }
    throw err;
  }
};

const extractJsonObject = (raw) => {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('Could not extract JSON from AI response');
    return JSON.parse(match[0]);
  }
};

/**
 * Transparent rule-based fallback used ONLY when GROQ_API_KEY is absent or Groq fails.
 * Always marks provider as 'fallback_rules' so UI distinguishes it honestly.
 */
const runFallbackClassification = ({ title = '', description = '', categoryHint }) => {
  const text = `${title} ${description}`.toLowerCase();
  const detectedLanguage = detectLanguageHeuristic(`${title} ${description}`);

  const categoryRules = [
    {
      category: 'Flood',
      terms: ['flood', 'waterlog', 'water logging', 'submerged', 'inundat', 'drain overflow', 'heavy rain', 'paani', 'pani bhar', 'baarish', 'barish', 'jalbharav', 'बाढ़', 'जलभराव', 'पानी भर', 'बारिश'],
      assistance: ['Water level assessment', 'Drainage clearance alert', 'Resident evacuation assessment'],
      skills: ['Crowd Guidance', 'Relief Distribution', 'Hindi & English'],
    },
    {
      category: 'Fire',
      terms: ['fire', 'smoke', 'flame', 'burn', 'short circuit', 'blast', 'explosion', 'aag', 'dhua', 'आग', 'धुआं', 'जल रहा'],
      assistance: ['Immediate official fire-service alert advisory', 'Crowd perimeter guidance', 'Utility isolation check'],
      skills: ['Crowd Guidance', 'Community Communication'],
    },
    {
      category: 'Road accident',
      terms: ['crash', 'collision', 'hit and run', 'bike accident', 'car accident', 'truck hit', 'accident', 'durghatna', 'दुर्घटना', 'टक्कर', 'एक्सीडेंट'],
      assistance: ['Official ambulance/police advisory', 'Safe traffic diversion check', 'Landmark relay'],
      skills: ['First Aid Awareness', 'Traffic Guidance'],
    },
    {
      category: 'Medical emergency',
      terms: ['medical', 'ambulance', 'unconscious', 'bleeding', 'heart', 'injured', 'fracture', 'cardiac', 'behosh', 'ghayal', 'घायल', 'बेहोश', 'एम्बुलेंस', 'चिकित्सा', 'दिल'],
      assistance: ['Official ambulance advisory', 'Scene clearance & directions', 'Basic first-aid qualified check'],
      skills: ['First Aid Awareness', 'Community Communication'],
    },
    {
      category: 'Fallen tree',
      terms: ['fallen tree', 'tree fell', 'uprooted', 'branch fell', 'tree block', 'ped gir', 'पेड़ गिर', 'पेड़ टूटा'],
      assistance: ['Road detour signage', 'Municipal tree-clearing assessment', 'Powerline hazard check'],
      skills: ['Traffic Guidance', 'Logistics Coordination'],
    },
    {
      category: 'Road blockage',
      terms: ['road block', 'blocked road', 'traffic jam', 'landslide', 'debris', 'pothole', 'collapsed wall', 'sadak band', 'raasta band', 'सड़क बंद', 'रास्ता बंद', 'मलबा', 'जाम'],
      assistance: ['Traffic diversion advisory', 'Hazard coning & warning', 'Road clearance coordination'],
      skills: ['Traffic Guidance', 'Logistics Coordination'],
    },
    {
      category: 'Infrastructure damage',
      terms: ['bridge', 'pole', 'wire', 'electric', 'pipe burst', 'sinkhole', 'crack', 'building', 'collapsed', 'sewage', 'transformer', 'bijli', 'taar', 'बिजली', 'तार', 'पाइप', 'पुल', 'इमारत', 'गड्ढा'],
      assistance: ['Utility hazard perimeter', 'Engineering inspection request', 'Resident warning notification'],
      skills: ['Community Communication', 'Crowd Guidance'],
    },
  ];

  let matched = null;
  let bestHits = 0;
  for (const rule of categoryRules) {
    const hits = rule.terms.filter((t) => text.includes(t)).length;
    if (hits > bestHits) {
      bestHits = hits;
      matched = rule;
    }
  }

  const category = matched?.category || categoryHint || 'Other';

  const criticalTerms = [
    'trapped', 'unconscious', 'life threatening', 'major fire', 'explosion', 'collapsed',
    'chest pain', 'severe bleeding', 'submerged house', 'electrocution', 'live wire',
    'फंसे', 'बेहोश', 'गंभीर', 'धमाका', 'इमारत गिरी', 'भीषण आग',
  ];
  const highTerms = [
    'fire', 'smoke', 'flood', 'rising water', 'injured', 'accident', 'blocked ambulance',
    'burst pipe', 'gas leak', 'knee deep', 'waist deep', 'आग', 'बाढ़', 'जलभराव', 'घायल', 'गैस रिसाव',
  ];
  const lowTerms = ['minor', 'small', 'slow', 'pothole', 'branch', 'garbage', 'street light', 'हल्का', 'छोटा'];

  let severity = 'Medium';
  if (criticalTerms.some((t) => text.includes(t))) {
    severity = 'Critical';
  } else if (highTerms.some((t) => text.includes(t)) || ['Fire', 'Medical emergency'].includes(category)) {
    severity = 'High';
  } else if (lowTerms.some((t) => text.includes(t))) {
    severity = 'Low';
  }

  // Extract clean keywords
  const stopwords = new Set(['the', 'and', 'for', 'with', 'near', 'from', 'that', 'this', 'have', 'has', 'are', 'was', 'were', 'been', 'into', 'over', 'area', 'there', 'very']);
  const rawTokens = `${title} ${description}`
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 3 && !stopwords.has(w));
  const keywords = [...new Set(rawTokens)].slice(0, 6);

  const summaryBase = title.trim() || description.trim().slice(0, 140);
  const summary =
    detectedLanguage === 'hi'
      ? `Preliminary report (Hindi original preserved): ${summaryBase.slice(0, 120)}. Category assessed as ${category} (${severity} priority).`
      : `${category} incident reported: ${summaryBase.slice(0, 140)}${summaryBase.length > 140 ? '…' : ''}`;

  const translatedSummary =
    detectedLanguage === 'hi' || detectedLanguage === 'mixed'
      ? `Detected ${detectedLanguage === 'hi' ? 'Hindi' : 'bilingual Hindi/English'} report classified under ${category} (${severity} preliminary severity). Review original description for full detail.`
      : '';

  const priorityMap = { Critical: 'Urgent', High: 'High', Medium: 'Standard', Low: 'Low' };
  const missingInfo = [];
  if (description.trim().length < 40) missingInfo.push('Additional description of scale or immediate hazards');
  if (!/near|sector|road|lane|gate|block|ward|junction|अंडरपास|रोड|सेक्टर/i.test(`${title} ${description}`)) {
    missingInfo.push('Exact landmark or street confirmation');
  }

  return {
    category,
    severity,
    confidence: Number((matched ? Math.min(0.72, 0.48 + bestHits * 0.08) : 0.35).toFixed(2)),
    summary,
    translatedSummary,
    detectedLanguage,
    assistanceRequired:
      matched?.assistance || ['Human verification assessment', 'Local situation check'],
    keywords: keywords.length ? keywords : [category.toLowerCase()],
    explanation: `Preliminary rule-based estimate derived from ${bestHits} matching keyword signal(s) for ${category}.`,
    missingInfo,
    verificationPriority: priorityMap[severity] || 'Standard',
    recommendedSkills: matched?.skills || ['Community Communication'],
    visionSupported: isVisionModel(),
    visionNote: isVisionModel()
      ? 'Configured model supports vision input.'
      : `Configured model (${env.GROQ_MODEL}) is text-only; uploaded photographs are stored for human review rather than AI vision classification.`,
    requiresHumanVerification: true,
    provider: 'fallback_rules',
    model: 'rule-based-fallback-v1',
    analyzedAt: new Date(),
  };
};

export const analyzeIncidentWithAI = async ({ title = '', description = '', categoryHint, address = '' }) => {
  if (!hasGroqKey()) {
    return runFallbackClassification({ title, description, categoryHint });
  }

  const systemPrompt = `You are the incident triage engine for CivicShield AI, a community emergency intelligence platform.
Analyse the citizen report (which may be in English, Hindi Devanagari, Hinglish Romanized Hindi, or mixed).
Return ONLY a valid JSON object matching this exact schema:
{
  "category": one of ${JSON.stringify(INCIDENT_CATEGORIES)},
  "severity": one of ${JSON.stringify(SEVERITY_LEVELS)},
  "confidence": number between 0 and 1 (classification confidence ONLY, NOT real-world severity),
  "summary": concise 1-sentence English summary (<= 220 chars) for administrators,
  "translatedSummary": if original text contains Hindi or Hinglish, provide normalised English translation summary; otherwise empty string "",
  "detectedLanguage": "en" | "hi" | "hinglish" | "mixed",
  "assistanceRequired": array of 2-4 cautious, non-assumptive assessment/support items,
  "keywords": array of 3-6 concise lowercase keywords,
  "explanation": brief 1-sentence rationale for the preliminary severity estimate,
  "missingInfo": array of 0-3 helpful details the verifier may request (e.g., exact landmark, injuries status),
  "verificationPriority": "Urgent" | "High" | "Standard" | "Low",
  "recommendedSkills": array of 1-3 safe community volunteer skills (e.g. "First Aid Awareness", "Traffic Guidance", "Crowd Guidance", "Relief Distribution", "Hindi & English"),
  "requiresHumanVerification": true
}
Rules:
- Never claim emergency services have been dispatched.
- Do not confuse AI confidence with emergency severity.
- Always set requiresHumanVerification to true.
- Preserve accuracy: do not invent addresses, casualties, or photo contents.`;

  const userPrompt = `Title: ${title || 'Not provided'}
User-selected category: ${categoryHint || 'Not provided'}
Location description: ${address || 'Not provided'}
Report description: ${description}`;

  try {
    const raw = await callGroqChat({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.1,
      jsonMode: true,
      maxTokens: 1500,
    });

    const parsedJson = extractJsonObject(raw);
    const validated = aiClassificationSchema.parse(parsedJson);

    return {
      ...validated,
      visionSupported: isVisionModel(),
      visionNote: isVisionModel()
        ? 'Configured model supports vision input.'
        : `Configured model (${env.GROQ_MODEL}) is text-only; uploaded photographs are preserved for human verifier inspection.`,
      requiresHumanVerification: true,
      provider: 'groq',
      model: env.GROQ_MODEL,
      analyzedAt: new Date(),
    };
  } catch (err) {
    console.warn('[AI] Groq classification unavailable, falling back to rules:', err.message);
    const fallback = runFallbackClassification({ title, description, categoryHint });
    return {
      ...fallback,
      fallbackReason: err.message,
    };
  }
};

export const compareDuplicatesWithAI = async ({ newReport, candidates }) => {
  if (!hasGroqKey() || !candidates.length) {
    return null;
  }

  const candidatePayload = candidates.slice(0, 8).map((c) => ({
    reportId: c.reportId,
    category: c.category,
    title: c.title,
    description: c.description.slice(0, 300),
    address: c.address,
    distanceMeters: c.distanceMeters,
    createdAt: c.createdAt,
  }));

  const systemPrompt = `You compare a newly submitted emergency report against nearby recent reports to flag POSSIBLE duplicates (never delete, only link for human verification).
Reports may be in English or Hindi.
Return ONLY valid JSON:
{
  "matches": [
    {
      "reportId": "string matching candidate reportId",
      "similarityScore": number 0..1,
      "reason": "short factual reason (<=160 chars)"
    }
  ]
}
Only include candidates with similarityScore >= 0.45.`;

  try {
    const raw = await callGroqChat({
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: JSON.stringify({
            newReport: {
              category: newReport.category,
              title: newReport.title,
              description: newReport.description.slice(0, 500),
              address: newReport.address,
            },
            candidates: candidatePayload,
          }),
        },
      ],
      temperature: 0.1,
      jsonMode: true,
      maxTokens: 1500,
    });

    const parsed = aiDuplicateComparisonSchema.parse(extractJsonObject(raw));
    const allowedIds = new Set(candidates.map((c) => c.reportId));
    return parsed.matches.filter((m) => allowedIds.has(m.reportId) && m.similarityScore >= 0.45);
  } catch (err) {
    console.warn('[AI] Groq duplicate comparison unavailable:', err.message);
    return null;
  }
};

export const answerAdminAssistantQuestion = async ({ question, contextData }) => {
  // Grounded deterministic summary for fallback mode
  const buildDeterministicAnswer = () => {
    const q = question.toLowerCase();
    const { totals, awaitingVerification, topAreas, pendingAssignments, todayIncidents } = contextData;

    if (q.includes('today') || q.includes('summari')) {
      return `Based on live database records (${totals.total} total incidents; ${totals.demoCount} marked as simulated demo):\n• Reported today: ${todayIncidents.length}\n• Pending verification: ${totals.pendingVerification}\n• Critical / High priority: ${totals.critical} critical, ${totals.high} high\n• Resolved: ${totals.resolved}\n• Pending volunteer assignments: ${pendingAssignments}` +
        (todayIncidents.length
          ? `\n\nToday's reports:\n${todayIncidents
              .slice(0, 5)
              .map((i) => `- [${i.reportId}] ${i.title} (${i.category}, ${i.severity}, ${i.verificationStatus})${i.isDemo ? ' [DEMO]' : ''}`)
              .join('\n')}`
          : '\n\nNo incidents have been submitted today.');
    }

    if (q.includes('verif') || q.includes('awaiting') || q.includes('pending')) {
      if (q.includes('assign') || q.includes('volunteer')) {
        return `There are currently ${pendingAssignments} pending volunteer assignment(s) awaiting acceptance or action, and ${totals.pendingVerification} incident report(s) awaiting administrator verification.`;
      }
      if (!awaitingVerification.length) {
        return 'There are currently 0 incidents awaiting verification in the database.';
      }
      return `There are ${totals.pendingVerification} incident(s) awaiting verification. Most recent:\n${awaitingVerification
        .slice(0, 6)
        .map((i) => `- [${i.reportId}] ${i.title} — ${i.category} (${i.severity} preliminary)${i.isDemo ? ' [DEMO]' : ''}`)
        .join('\n')}`;
    }

    if (q.includes('area') || q.includes('location') || q.includes('where') || q.includes('highest')) {
      if (!topAreas.length) {
        return 'No location/area counts are currently available in the database.';
      }
      return `Areas with the highest number of recorded reports (from stored database records):\n${topAreas
        .map((a, idx) => `${idx + 1}. ${a.area || 'Unspecified location'} — ${a.count} report(s)`)
        .join('\n')}`;
    }

    if (q.includes('volunteer') || q.includes('assignment')) {
      return `Volunteer coordination summary (from database):\n• Active/registered volunteers: ${totals.volunteers}\n• Available volunteers: ${totals.availableVolunteers}\n• Pending assignments awaiting response: ${pendingAssignments}\n• In-progress/accepted assignments: ${contextData.activeAssignments}`;
    }

    return `Live CivicShield AI snapshot (from MongoDB records):\n• Total incidents: ${totals.total} (${totals.demoCount} demo, ${totals.total - totals.demoCount} real)\n• Pending verification: ${totals.pendingVerification}\n• Critical: ${totals.critical} | High: ${totals.high}\n• Resolved: ${totals.resolved}\n• Volunteers: ${totals.volunteers} (${totals.availableVolunteers} available)\n• Pending assignments: ${pendingAssignments}\n\nNote: Running in deterministic data-grounded fallback mode because GROQ_API_KEY is not configured.`;
  };

  if (!hasGroqKey()) {
    return {
      answer: buildDeterministicAnswer(),
      provider: 'fallback_rules',
      model: 'db-grounded-fallback-v1',
      dataScope: contextData.dataScope,
      generatedAt: new Date(),
    };
  }

  const systemPrompt = `You are the CivicShield AI Administrator Assistant.
Answer the admin's question using ONLY the JSON database snapshot provided below.
STRICT RULES:
1. NEVER invent, guess, or extrapolate numbers, report IDs, areas, or statuses not present in the snapshot.
2. Always state clearly when counts include simulated [DEMO] records.
3. Never claim emergency services have been dispatched.
4. Clearly distinguish AI preliminary severity from admin-verified status.
5. Keep answers concise, structured with short bullets, and directly actionable.`;

  try {
    const answer = await callGroqChat({
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `Database Snapshot (JSON):\n${JSON.stringify(contextData)}\n\nAdmin Question: ${question}`,
        },
      ],
      temperature: 0.15,
      jsonMode: false,
      maxTokens: 1200,
    });

    return {
      answer: answer.trim(),
      provider: 'groq',
      model: env.GROQ_MODEL,
      dataScope: contextData.dataScope,
      generatedAt: new Date(),
    };
  } catch (err) {
    console.warn('[AI] Groq assistant unavailable, falling back:', err.message);
    return {
      answer: buildDeterministicAnswer(),
      provider: 'fallback_rules',
      model: 'db-grounded-fallback-v1',
      fallbackReason: err.message,
      dataScope: contextData.dataScope,
      generatedAt: new Date(),
    };
  }
};

export const getAiStatus = () => ({
  groqConfigured: hasGroqKey(),
  model: env.GROQ_MODEL,
  mode: hasGroqKey() ? 'groq' : 'fallback_rules',
  visionSupported: isVisionModel(),
  supportedLanguages: ['English', 'Hindi', 'Hinglish'],
});

const responsePlanSchema = z.object({
  checklist: z.array(z.string().max(180)).min(2).max(8),
  suggestedResources: z.array(z.string().max(120)).max(6).default([]),
  safetyPrecautions: z.array(z.string().max(180)).min(1).max(6),
  missingInformation: z.array(z.string().max(160)).max(6).default([]),
  recommendedDepartment: z.string().max(120).default('Disaster Management Desk'),
  escalationAdvice: z.string().max(260).default(''),
  responderBrief: z.string().max(400).default(''),
});

export const generateResponsePlanWithAI = async (incident) => {
  const buildFallback = () => {
    const deptByCategory = {
      Flood: 'Disaster Management Desk',
      Fire: 'Fire Response Liaison',
      'Road accident': 'Police & Traffic Liaison',
      'Medical emergency': 'Medical Response Liaison',
      'Road blockage': 'Municipal Maintenance',
      'Fallen tree': 'Municipal Maintenance',
      'Infrastructure damage': 'Infrastructure Assessment Team',
    };
    return {
      checklist: [
        'Verify citizen description and attached media manually before public confirmation.',
        'Confirm exact location / landmark and whether official emergency services (112/101/108) are needed.',
        'Check linked duplicate reports in the same corridor to avoid overlapping assignments.',
        'Assign only an available responder with safe, non-hazardous assistance instructions.',
      ],
      suggestedResources: ['Standard safety cones / high-visibility vest', 'Communication phone for updates', 'Verified nearby shelter/facility lookup'],
      safetyPrecautions: [
        'Do not direct community volunteers into active fire, deep floodwater, or live electrical hazards.',
        'Maintain a safe perimeter and contact official emergency services for life-safety threats.',
      ],
      missingInformation: incident.aiAnalysis?.missingInfo?.length
        ? incident.aiAnalysis.missingInfo
        : ['Confirm whether any injuries or immediate hazards exist at the scene.'],
      recommendedDepartment: deptByCategory[incident.category] || 'Disaster Management Desk',
      escalationAdvice:
        ['Critical', 'High'].includes(incident.severity)
          ? 'Consider escalating for urgent administrator review and advising direct contact with official emergency helplines.'
          : 'Proceed with standard human verification workflow.',
      responderBrief: `${incident.reportId} (${incident.category}, preliminary ${incident.severity}): ${incident.title}. Address: ${incident.address || 'Not provided'}.`,
      provider: 'fallback_rules',
      model: 'rule-based-fallback-v1',
      generatedAt: new Date(),
      disclaimer:
        'AI-assisted recommendation only. Does NOT verify the incident, confirm resource availability, or dispatch emergency services.',
    };
  };

  if (!hasGroqKey()) return buildFallback();

  const systemPrompt = `You are the CivicShield AI Emergency Response Planning Assistant.
Return ONLY valid JSON matching this schema:
{
  "checklist": [3-6 actionable verification & safe coordination steps],
  "suggestedResources": [2-4 general non-invented resource categories],
  "safetyPrecautions": [2-4 safety warnings for community volunteers],
  "missingInformation": [1-4 details still needed],
  "recommendedDepartment": string (one of: "Fire Response Liaison", "Medical Response Liaison", "Police & Traffic Liaison", "Municipal Maintenance", "Disaster Management Desk", "Infrastructure Assessment Team"),
  "escalationAdvice": concise sentence,
  "responderBrief": concise 1-2 sentence briefing for an assigned volunteer
}
Rules:
- Never claim emergency services are dispatched.
- Never invent available vehicles, beds, or exact counts not provided.
- Never direct untrained volunteers into dangerous rescues.`;

  try {
    const raw = await callGroqChat({
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: JSON.stringify({
            reportId: incident.reportId,
            category: incident.category,
            severity: incident.severity,
            title: incident.title,
            description: (incident.description || '').slice(0, 800),
            address: incident.address || 'Not provided',
            hasGps: Boolean(incident.coordinates?.coordinates?.length === 2),
            isSos: Boolean(incident.isSos),
            existingSummary: incident.aiSummary || '',
          }),
        },
      ],
      temperature: 0.2,
      jsonMode: true,
      maxTokens: 1500,
    });
    const parsed = responsePlanSchema.parse(extractJsonObject(raw));
    return {
      ...parsed,
      provider: 'groq',
      model: env.GROQ_MODEL,
      generatedAt: new Date(),
      disclaimer:
        'AI-assisted recommendation only. Does NOT verify the incident, confirm resource availability, or dispatch emergency services.',
    };
  } catch (err) {
    console.warn('[AI] Response plan fallback:', err.message);
    return buildFallback();
  }
};

const riskAnalystSchema = z.object({
  clusterSummary: z.string().max(400),
  geographicPatterns: z.array(z.string().max(200)).max(5).default([]),
  frequencyChanges: z.string().max(260).default('Insufficient historical baseline data.'),
  contributingFactors: z.array(z.string().max(180)).max(5).default([]),
  recommendedActions: z.array(z.string().max(200)).max(6).default([]),
  suggestedDepartments: z.array(z.string().max(120)).max(4).default([]),
  suggestedResources: z.array(z.string().max(120)).max(5).default([]),
  missingInformation: z.array(z.string().max(180)).max(5).default([]),
  riskInterpretation: z.string().max(320),
  escalationRecommendation: z.string().max(240).default(''),
});

export const analyzeCivicRiskWithAI = async ({ clusters = [], weather = null, timeWindowDays = 7 } = {}) => {
  const supportingIds = [...new Set(clusters.flatMap((c) => c.contributingReportIds || []))].slice(0, 20);
  const buildFallback = () => {
    const top = clusters[0];
    return {
      clusterSummary: top
        ? `Highest statistical concentration: ${top.reportCount} ${top.category} report(s) near ${top.areaLabel} (${top.riskLevel}, ${top.riskScore}/100).`
        : `No active clusters detected in the past ${timeWindowDays} day(s).`,
      geographicPatterns: clusters.slice(0, 4).map((c) => `${c.category} near ${c.areaLabel}: ${c.reportCount} report(s), ${c.verifiedCount} verified`),
      frequencyChanges: top?.historicalComparison?.note || 'Insufficient prior-period records for comparison.',
      contributingFactors: [
        'Concentrated citizen reporting in specific corridors',
        ...(weather?.riskEstimate?.level ? [`Observed weather rainfall indicator: ${weather.riskEstimate.level} (${weather.precipitationMm ?? 0} mm)`] : []),
      ],
      recommendedActions: [
        'Prioritise human verification of unverified reports inside top clusters.',
        'Cross-check linked duplicate pairs before assigning multiple responders.',
        'Review unassigned Critical/High incidents inside the Situation Room.',
      ],
      suggestedDepartments: ['Disaster Management Desk', 'Municipal Maintenance'],
      suggestedResources: ['Field assessment personnel', 'Traffic diversion signage', 'Communication relay'],
      missingInformation: ['Ground verification of pending reports', 'Official meteorological advisories if applicable'],
      riskInterpretation:
        'Statistical clustering reflects stored report density, NOT a scientifically validated disaster probability or confirmed emergency.',
      escalationRecommendation: clusters.some((c) => c.riskLevel === 'Critical')
        ? 'Escalate verified critical clusters for immediate administrator review.'
        : 'Continue standard monitoring and verification.',
      supportingReportIds: supportingIds,
      uncertaintyNote: 'Generated via deterministic rule-based fallback because live Groq analysis was unavailable.',
      provider: 'fallback_rules',
      model: 'rule-based-fallback-v1',
      generatedAt: new Date(),
      disclaimer: 'AI-generated analytical recommendation only. Does not verify incidents, dispatch services, or override administrators.',
    };
  };

  if (!hasGroqKey() || !clusters.length) return buildFallback();

  const systemPrompt = `You are the CivicShield AI Civic Risk Analyst.
Analyse ONLY the structured cluster and weather evidence provided.
Return ONLY valid JSON:
{
  "clusterSummary": concise 1-2 sentence overview,
  "geographicPatterns": [2-4 concise observations referencing actual area names and counts],
  "frequencyChanges": 1 sentence summarizing historical comparison (say insufficient if prior=0),
  "contributingFactors": [1-4 cautious possible factors],
  "recommendedActions": [3-5 non-automated administrator actions],
  "suggestedDepartments": [1-3 internal CivicShield coordination teams],
  "suggestedResources": [2-4 general resource categories],
  "missingInformation": [1-4 data gaps],
  "riskInterpretation": 1-2 sentences reminding that statistical density != confirmed disaster probability,
  "escalationRecommendation": concise guidance
}
STRICT RULES:
- Never fabricate counts, IDs, weather warnings, or locations.
- Never claim emergency services are dispatched or incidents are verified by AI.`;

  try {
    const raw = await callGroqChat({
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: JSON.stringify({
            timeWindowDays,
            clusterCount: clusters.length,
            topClusters: clusters.slice(0, 6).map((c) => ({
              clusterId: c.clusterId,
              areaLabel: c.areaLabel,
              category: c.category,
              riskLevel: c.riskLevel,
              riskScore: c.riskScore,
              reportCount: c.reportCount,
              verifiedCount: c.verifiedCount,
              unverifiedCount: c.unverifiedCount,
              dataSufficiency: c.dataSufficiency,
              historicalComparison: c.historicalComparison,
              supportingIds: c.contributingReportIds,
            })),
            weather: weather
              ? {
                  precipitationMm: weather.precipitationMm,
                  riskLevel: weather.riskEstimate?.level,
                  source: weather.source,
                }
              : null,
          }),
        },
      ],
      temperature: 0.2,
      jsonMode: true,
      maxTokens: 1600,
    });
    const parsed = riskAnalystSchema.parse(extractJsonObject(raw));
    return {
      ...parsed,
      supportingReportIds: supportingIds,
      uncertaintyNote: 'AI interpretation is bounded by stored reports, unverified entries, and simulated demo data when included.',
      provider: 'groq',
      model: env.GROQ_MODEL,
      generatedAt: new Date(),
      disclaimer: 'AI-generated analytical recommendation only. Does not verify incidents, dispatch services, or override administrators.',
    };
  } catch (err) {
    console.warn('[AI] Risk Analyst fallback:', err.message);
    return buildFallback();
  }
};
