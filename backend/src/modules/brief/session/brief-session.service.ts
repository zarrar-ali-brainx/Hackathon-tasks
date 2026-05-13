import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type {
  BriefSessionStatus,
  ClarifyingQuestion,
  JiraNode,
  ParsedRequirements,
  RequirementSession,
} from './brief-session.types';

@Injectable()
export class BriefSessionService {
  private readonly sessions = new Map<string, RequirementSession>();

  createSession(rawInput: string): RequirementSession {
    const id = randomUUID();
    const session: RequirementSession = {
      id,
      rawInput,
      parsedData: null,
      questions: [],
      answers: {},
      clarificationLog: [],
      status: 'collecting',
      jiraOutput: null,
      createdAt: Date.now(),
    };
    this.sessions.set(id, session);
    return session;
  }

  getOrThrow(id: string): RequirementSession {
    const s = this.sessions.get(id);
    if (!s) {
      throw new NotFoundException(`Session ${id} not found`);
    }
    return s;
  }

  update(
    id: string,
    patch: Partial<
      Pick<
        RequirementSession,
        | 'rawInput'
        | 'parsedData'
        | 'questions'
        | 'answers'
        | 'clarificationLog'
        | 'status'
        | 'jiraOutput'
      >
    >,
  ): RequirementSession {
    const s = this.getOrThrow(id);
    const next = { ...s, ...patch };
    this.sessions.set(id, next);
    return next;
  }

  setStatus(id: string, status: BriefSessionStatus): RequirementSession {
    return this.update(id, { status });
  }

  setQuestions(id: string, questions: ClarifyingQuestion[]): RequirementSession {
    return this.update(id, { questions });
  }

  setAnswer(id: string, questionId: string, answer: string): RequirementSession {
    const s = this.getOrThrow(id);
    const answers = { ...s.answers, [questionId]: answer };
    return this.update(id, { answers });
  }

  setParsed(id: string, parsedData: ParsedRequirements): RequirementSession {
    return this.update(id, { parsedData });
  }

  setJira(id: string, jiraOutput: JiraNode): RequirementSession {
    return this.update(id, { jiraOutput, status: 'done' });
  }
}
