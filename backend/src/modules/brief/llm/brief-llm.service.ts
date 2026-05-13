import { BadGatewayException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { randomUUID } from 'crypto';
import type { ClarifyingQuestion } from '../session/brief-session.types';
import type { JiraNode } from '../session/brief-session.types';
import type { ParsedRequirements } from '../session/brief-session.types';
import {
  capQuestionCount,
  dedupeWithinBatch,
  filterAgainstPriorQuestions,
} from './brief-ambiguity-postprocess';

const STRICT_JSON_RULES = `Rules:
- Output ONLY a single valid JSON object. No markdown, no code fences, no commentary.
- Never invent facts. If information is missing or unclear, reflect that in structured fields or questions — do not guess.
`;

function stripJsonFences(raw: string): string {
  let s = raw.trim();
  if (s.startsWith('```')) {
    s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  }
  return s.trim();
}

function asStringArray(v: unknown): string[] {
  if (Array.isArray(v)) {
    return v.map((x) => String(x).trim()).filter((x) => x.length > 0);
  }
  if (typeof v === 'string' && v.trim()) {
    return [v.trim()];
  }
  return [];
}

function parseParsedRequirements(data: unknown): ParsedRequirements {
  if (!data || typeof data !== 'object') {
    throw new BadGatewayException('LLM parse: invalid JSON shape');
  }
  const o = data as Record<string, unknown>;
  return {
    features: asStringArray(o.features),
    actors: asStringArray(o.actors),
    goals: asStringArray(o.goals),
    constraints: asStringArray(o.constraints),
    missing_information: asStringArray(o.missing_information),
  };
}

function parseQuestionsPayload(data: unknown): Omit<
  ClarifyingQuestion,
  'id'
>[] {
  if (!data || typeof data !== 'object') {
    throw new BadGatewayException('LLM ambiguity: invalid JSON shape');
  }
  const o = data as Record<string, unknown>;
  const rawList = o.questions;
  if (!Array.isArray(rawList)) {
    return [];
  }
  const out: Omit<ClarifyingQuestion, 'id'>[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const q = item as Record<string, unknown>;
    const text = typeof q.text === 'string' ? q.text.trim() : '';
    if (!text) continue;
    const options = asStringArray(q.options);
    if (options.length < 2) continue;
    const allowCustom =
      typeof q.allowCustom === 'boolean'
        ? q.allowCustom
        : typeof q.allow_custom === 'boolean'
          ? q.allow_custom
          : true;
    out.push({ text, options, allowCustom });
  }
  return out;
}

function parseAmbiguityConfidence(data: unknown): number | null {
  if (!data || typeof data !== 'object') return null;
  const o = data as Record<string, unknown>;
  const keys = ['overall_confidence', 'overallConfidence', 'confidence'];
  for (const k of keys) {
    const v = o[k];
    if (typeof v === 'number' && Number.isFinite(v)) {
      return Math.min(1, Math.max(0, v));
    }
    if (typeof v === 'string') {
      const n = parseFloat(v);
      if (Number.isFinite(n)) return Math.min(1, Math.max(0, n));
    }
  }
  return null;
}

function parseJiraRoot(data: unknown): JiraNode {
  if (!data || typeof data !== 'object') {
    throw new BadGatewayException('LLM Jira: invalid JSON shape');
  }
  const o = data as Record<string, unknown>;
  const root = o.root ?? o.epic ?? o;
  return normalizeJiraNode(root, 'epic');
}

function normalizeJiraNode(
  node: unknown,
  defaultType: JiraNode['type'],
): JiraNode {
  if (!node || typeof node !== 'object') {
    throw new BadGatewayException('LLM Jira: invalid node');
  }
  const n = node as Record<string, unknown>;
  const typeRaw = typeof n.type === 'string' ? n.type.toLowerCase() : '';
  const type: JiraNode['type'] =
    typeRaw === 'epic' ||
    typeRaw === 'story' ||
    typeRaw === 'task' ||
    typeRaw === 'subtask'
      ? (typeRaw as JiraNode['type'])
      : defaultType;
  const title =
    typeof n.title === 'string'
      ? n.title.trim()
      : typeof n.summary === 'string'
        ? n.summary.trim()
        : '';
  if (!title) {
    throw new BadGatewayException('LLM Jira: missing title');
  }
  const description =
    typeof n.description === 'string' ? n.description.trim() : undefined;
  const key = typeof n.key === 'string' ? n.key.trim() : undefined;
  let children: JiraNode[] | undefined;
  const rawChildren = n.children;
  if (Array.isArray(rawChildren)) {
    const nextDefault: JiraNode['type'] =
      type === 'epic'
        ? 'story'
        : type === 'story'
          ? 'task'
          : type === 'task'
            ? 'subtask'
            : 'subtask';
    children = rawChildren.map((c) => normalizeJiraNode(c, nextDefault));
  }
  return { type, title, description, key, children };
}

function clamp01(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, value));
}

function clampInt(
  value: number,
  fallback: number,
  min: number,
  max: number,
): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

@Injectable()
export class BriefLlmService {
  private readonly client: OpenAI;
  private readonly model: string;
  private readonly ambiguityConfidenceThreshold: number;
  private readonly ambiguityMaxQuestions: number;
  private readonly ambiguityPriorDedupeSimilarity: number;

  constructor(private readonly config: ConfigService) {
    const key = this.config.get<string>('openaiApiKey')?.trim() ?? '';
    this.client = new OpenAI({ apiKey: key || 'missing-key' });
    this.model =
      this.config.get<string>('openaiModel')?.trim() || 'gpt-4.1-mini';
    this.ambiguityConfidenceThreshold = clamp01(
      Number(this.config.get<number | string>('ambiguityConfidenceClearThreshold')),
      0.78,
    );
    this.ambiguityMaxQuestions = clampInt(
      Number(this.config.get<number | string>('ambiguityMaxQuestionsPerRound')),
      6,
      1,
      20,
    );
    this.ambiguityPriorDedupeSimilarity = clamp01(
      Number(this.config.get<number | string>('ambiguityPriorDedupeSimilarity')),
      0.62,
    );
  }

  assertConfigured(): void {
    const key = this.config.get<string>('openaiApiKey')?.trim();
    if (!key) {
      throw new BadGatewayException(
        'OPENAI_API_KEY is not configured on the server.',
      );
    }
  }

  private async completeJson(system: string, user: string): Promise<string> {
    this.assertConfigured();
    try {
      const res = await this.client.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.2,
      });
      const content = res.choices[0]?.message?.content;
      if (!content) {
        throw new BadGatewayException('Empty LLM response');
      }
      return stripJsonFences(content);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      throw new BadGatewayException(`OpenAI request failed: ${msg}`);
    }
  }

  async parseRequirements(requirementText: string): Promise<ParsedRequirements> {
    const system = `${STRICT_JSON_RULES}
You extract structured requirements from unstructured client text.
Return JSON with exactly these keys (arrays of short strings; use [] if unknown):
{ "features": string[], "actors": string[], "goals": string[], "constraints": string[], "missing_information": string[] }
Do not assume unstated details — list gaps under missing_information.`;

    const raw = await this.completeJson(
      system,
      `RequirementText:\n${requirementText}`,
    );
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new BadGatewayException('LLM parse: response was not valid JSON');
    }
    return parseParsedRequirements(parsed);
  }

  async detectAmbiguities(
    requirementText: string,
    parsed: ParsedRequirements,
    qaBlock: string,
    priorQuestionTexts: string[],
  ): Promise<ClarifyingQuestion[]> {
    const maxQ = this.ambiguityMaxQuestions;
    const confThreshold = this.ambiguityConfidenceThreshold;
    const priorDedupe = this.ambiguityPriorDedupeSimilarity;

    const system = `${STRICT_JSON_RULES}
You detect ambiguity for building software requirements and Jira tickets.

Return JSON with EXACTLY this shape:
{
  "overall_confidence": number,
  "questions": [ { "text": string, "options": string[] (at least 2 distinct options), "allowCustom": boolean } ]
}

overall_confidence must be between 0 and 1:
- 1.0 means you believe the RequirementText + Parsed JSON + Prior clarifications are already specific enough that an engineer could implement without asking NEW clarification questions.
- Lower values mean important ambiguity remains.

Rules for questions:
- If Prior clarifications (Q→A) already resolved a topic, DO NOT ask about it again. Do not paraphrase the same question with different wording.
- Each question must target a materially NEW gap compared to the "Already-asked question titles" list.
- If no material NEW gaps remain, return "questions": [] and set overall_confidence to at least 0.9.
- Never output more than ${maxQ} questions in the array (you may output fewer).
- Each question must be answerable via multiple choice; set allowCustom true when free text may be needed.`;

    const priorTitles =
      priorQuestionTexts.length > 0
        ? priorQuestionTexts.map((t, i) => `${i + 1}. ${t}`).join('\n')
        : '(none — first clarification pass for this session)';

    const user = `RequirementText:\n${requirementText}\n\nParsed JSON:\n${JSON.stringify(parsed)}\n\nPrior clarifications (Q→A):\n${qaBlock || '(none)'}\n\nAlready-asked question titles (do NOT repeat or lightly rephrase):\n${priorTitles}`;

    const raw = await this.completeJson(system, user);
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      throw new BadGatewayException(
        'LLM ambiguity: response was not valid JSON',
      );
    }

    const confidence = parseAmbiguityConfidence(data);
    let rawQuestions = parseQuestionsPayload(data);

    if (confidence !== null && confidence >= confThreshold) {
      rawQuestions = [];
    } else {
      rawQuestions = filterAgainstPriorQuestions(
        rawQuestions,
        priorQuestionTexts,
        priorDedupe,
      );
      rawQuestions = dedupeWithinBatch(rawQuestions);
      rawQuestions = capQuestionCount(rawQuestions, maxQ);
    }

    return rawQuestions.map((q) => ({ ...q, id: randomUUID() }));
  }

  async refineRequirements(
    requirementText: string,
    parsed: ParsedRequirements,
    qaBlock: string,
  ): Promise<ParsedRequirements> {
    const system = `${STRICT_JSON_RULES}
You update structured requirements using new clarifications. Never invent facts.
Return JSON with keys:
{ "features": string[], "actors": string[], "goals": string[], "constraints": string[], "missing_information": string[] }
Merge clarified facts into the arrays.
CRITICAL: Remove any missing_information item that is now answered or no longer applicable thanks to the clarifications. Do not keep "unknown" placeholders for topics that the user clarified.`;

    const user = `RequirementText:\n${requirementText}\n\nCurrent parsed JSON:\n${JSON.stringify(parsed)}\n\nNew clarifications (Q→A):\n${qaBlock}`;

    const raw = await this.completeJson(system, user);
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      throw new BadGatewayException('LLM refine: response was not valid JSON');
    }
    return parseParsedRequirements(data);
  }

  async generateJiraTickets(
    requirementText: string,
    parsed: ParsedRequirements,
    qaBlock: string,
  ): Promise<JiraNode> {
    const system = `${STRICT_JSON_RULES}
You produce a developer-ready Jira-style breakdown: one EPIC with nested STORIES, TASKS, and SUBTASKS.
Return JSON: { "root": { "type": "epic", "title": string, "description"?: string, "children": [ nested nodes with "type": "story"|"task"|"subtask", "title", optional "description", optional "children" ] } }
Titles must be concrete and actionable. Do not invent requirements beyond the clarified text and parsed JSON.`;

    const user = `RequirementText:\n${requirementText}\n\nParsed JSON:\n${JSON.stringify(parsed)}\n\nClarifications:\n${qaBlock || '(none)'}`;

    const raw = await this.completeJson(system, user);
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      throw new BadGatewayException('LLM Jira: response was not valid JSON');
    }
    return parseJiraRoot(data);
  }
}
