import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { BriefLlmService } from '../llm/brief-llm.service';
import { BriefSessionService } from '../session/brief-session.service';
import type { RequirementSession } from '../session/brief-session.types';
import { buildBriefDocxBuffer } from './brief-docx.builder';
import { buildBriefPdfBuffer } from './brief-pdf.builder';

function formatClarificationLog(
  log: RequirementSession['clarificationLog'],
): string {
  if (!log.length) return '';
  return log.map((e) => `Q: ${e.question}\nA: ${e.answer}`).join('\n\n');
}

@Injectable()
export class BriefWorkflowService {
  constructor(
    private readonly sessions: BriefSessionService,
    private readonly llm: BriefLlmService,
  ) {}

  private validateAnswerForQuestion(
    q: { text: string; options: string[]; allowCustom: boolean },
    trimmed: string,
  ): void {
    if (!trimmed) {
      throw new BadRequestException('answer must not be empty');
    }
    if (!q.allowCustom) {
      const match = q.options.some(
        (o) => o.trim().toLowerCase() === trimmed.toLowerCase(),
      );
      if (!match) {
        throw new BadRequestException(
          `answer for "${q.text.slice(0, 80)}…" must be one of the provided options`,
        );
      }
    }
  }

  async process(sessionId: string) {
    this.llm.assertConfigured();
    const session = this.sessions.getOrThrow(sessionId);
    const parseInput =
      session.clarificationLog.length > 0
        ? `${session.rawInput}\n\n--- Clarifications ---\n${formatClarificationLog(session.clarificationLog)}`
        : session.rawInput;

    const parsed = await this.llm.parseRequirements(parseInput);
    this.sessions.setParsed(sessionId, parsed);

    const qaBlock = formatClarificationLog(session.clarificationLog);
    const priorQuestionTitles = session.clarificationLog.map((e) => e.question);
    const questions = await this.llm.detectAmbiguities(
      session.rawInput,
      parsed,
      qaBlock,
      priorQuestionTitles,
    );

    const status = questions.length > 0 ? 'clarifying' : 'ready';
    this.sessions.setQuestions(sessionId, questions);
    this.sessions.setStatus(sessionId, status);

    const next = this.sessions.getOrThrow(sessionId);
    return {
      sessionId: next.id,
      status: next.status,
      parsedData: next.parsedData,
      questions: next.questions,
    };
  }

  async submitAnswer(
    sessionId: string,
    questionId: string,
    answer: string,
  ) {
    this.llm.assertConfigured();
    const session = this.sessions.getOrThrow(sessionId);
    const q = session.questions.find((x) => x.id === questionId);
    if (!q) {
      throw new BadRequestException('Unknown questionId for this session');
    }
    const trimmed = answer.trim();
    this.validateAnswerForQuestion(q, trimmed);

    this.sessions.setAnswer(sessionId, questionId, trimmed);
    const withAnswer = this.sessions.getOrThrow(sessionId);
    const clarificationLog = [
      ...withAnswer.clarificationLog,
      { question: q.text, answer: trimmed },
    ];
    this.sessions.update(sessionId, { clarificationLog });

    const s2 = this.sessions.getOrThrow(sessionId);
    if (!s2.parsedData) {
      throw new BadRequestException('Session has no parsed data yet');
    }
    const qaBlock = formatClarificationLog(s2.clarificationLog);
    const refined = await this.llm.refineRequirements(
      s2.rawInput,
      s2.parsedData,
      qaBlock,
    );
    this.sessions.setParsed(sessionId, refined);

    const questions = await this.llm.detectAmbiguities(
      s2.rawInput,
      refined,
      qaBlock,
      s2.clarificationLog.map((e) => e.question),
    );
    const status = questions.length > 0 ? 'clarifying' : 'ready';
    this.sessions.setQuestions(sessionId, questions);
    this.sessions.setStatus(sessionId, status);

    const next = this.sessions.getOrThrow(sessionId);
    return {
      sessionId: next.id,
      status: next.status,
      parsedData: next.parsedData,
      questions: next.questions,
    };
  }

  /**
   * Apply answers for every current clarifying question, then run refine + ambiguity once.
   */
  async submitAnswersBatch(
    sessionId: string,
    entries: { questionId: string; answer: string }[],
  ) {
    this.llm.assertConfigured();
    const session = this.sessions.getOrThrow(sessionId);
    const current = session.questions;
    if (current.length === 0) {
      throw new BadRequestException('There are no active questions to answer');
    }

    const expectedIds = new Set(current.map((q) => q.id));
    const byId = new Map<string, string>();
    for (const e of entries) {
      const id = e.questionId?.trim();
      const ans = e.answer?.trim();
      if (!id || !ans) {
        throw new BadRequestException('Each entry needs questionId and answer');
      }
      if (byId.has(id)) {
        throw new BadRequestException(`Duplicate questionId: ${id}`);
      }
      byId.set(id, ans);
    }

    if (byId.size !== expectedIds.size) {
      throw new BadRequestException(
        'You must submit exactly one answer per active question for this round',
      );
    }
    for (const id of expectedIds) {
      if (!byId.has(id)) {
        throw new BadRequestException(`Missing answer for question ${id}`);
      }
    }
    for (const id of byId.keys()) {
      if (!expectedIds.has(id)) {
        throw new BadRequestException(`Unknown questionId: ${id}`);
      }
    }

    for (const q of current) {
      const trimmed = byId.get(q.id)!;
      this.validateAnswerForQuestion(q, trimmed);
    }

    let answers = { ...session.answers };
    let clarificationLog = [...session.clarificationLog];
    for (const q of current) {
      const trimmed = byId.get(q.id)!;
      answers = { ...answers, [q.id]: trimmed };
      clarificationLog = [...clarificationLog, { question: q.text, answer: trimmed }];
    }
    this.sessions.update(sessionId, { answers, clarificationLog });

    const s2 = this.sessions.getOrThrow(sessionId);
    if (!s2.parsedData) {
      throw new BadRequestException('Session has no parsed data yet');
    }
    const qaBlock = formatClarificationLog(s2.clarificationLog);
    const refined = await this.llm.refineRequirements(
      s2.rawInput,
      s2.parsedData,
      qaBlock,
    );
    this.sessions.setParsed(sessionId, refined);

    const questions = await this.llm.detectAmbiguities(
      s2.rawInput,
      refined,
      qaBlock,
      s2.clarificationLog.map((e) => e.question),
    );
    const status = questions.length > 0 ? 'clarifying' : 'ready';
    this.sessions.setQuestions(sessionId, questions);
    this.sessions.setStatus(sessionId, status);

    const next = this.sessions.getOrThrow(sessionId);
    return {
      sessionId: next.id,
      status: next.status,
      parsedData: next.parsedData,
      questions: next.questions,
    };
  }

  getSnapshot(sessionId: string) {
    const s = this.sessions.getOrThrow(sessionId);
    return {
      sessionId: s.id,
      status: s.status,
      rawInput: s.rawInput,
      parsedData: s.parsedData,
      questions: s.questions,
      answers: s.answers,
      jiraOutput: s.jiraOutput,
    };
  }

  async getFinal(sessionId: string) {
    this.llm.assertConfigured();
    const s = this.sessions.getOrThrow(sessionId);
    if (s.status === 'done' && s.jiraOutput) {
      return { sessionId: s.id, status: s.status, jira: s.jiraOutput };
    }
    if (s.status !== 'ready') {
      throw new ConflictException(
        'Requirements are not complete; resolve clarifying questions first.',
      );
    }
    if (!s.parsedData) {
      throw new ConflictException('Session has no parsed data.');
    }
    const qaBlock = formatClarificationLog(s.clarificationLog);
    const jira = await this.llm.generateJiraTickets(
      s.rawInput,
      s.parsedData,
      qaBlock,
    );
    this.sessions.setJira(sessionId, jira);
    const next = this.sessions.getOrThrow(sessionId);
    return { sessionId: next.id, status: next.status, jira: next.jiraOutput! };
  }

  async exportDocx(sessionId: string): Promise<{ buffer: Buffer; filename: string }> {
    const s = this.sessions.getOrThrow(sessionId);
    if (!s.jiraOutput) {
      throw new ConflictException(
        'No Jira export yet. Call GET /session/:id/final first.',
      );
    }
    const buffer = await buildBriefDocxBuffer({
      jira: s.jiraOutput,
      parsed: s.parsedData,
    });
    return { buffer, filename: `brief-${sessionId}.docx` };
  }

  async exportPdf(sessionId: string): Promise<{ buffer: Buffer; filename: string }> {
    const s = this.sessions.getOrThrow(sessionId);
    if (!s.jiraOutput) {
      throw new ConflictException(
        'No Jira export yet. Call GET /session/:id/final first.',
      );
    }
    const buffer = await buildBriefPdfBuffer({
      jira: s.jiraOutput,
      parsed: s.parsedData,
    });
    return { buffer, filename: `brief-${sessionId}.pdf` };
  }
}
