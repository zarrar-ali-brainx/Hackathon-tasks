export type BriefSessionStatus =
  | 'collecting'
  | 'clarifying'
  | 'ready'
  | 'done';

export interface ClarifyingQuestion {
  id: string;
  text: string;
  options: string[];
  allowCustom: boolean;
}

export interface ParsedRequirements {
  features: string[];
  actors: string[];
  goals: string[];
  constraints: string[];
  missing_information: string[];
}

export interface JiraNode {
  type: 'epic' | 'story' | 'task' | 'subtask';
  key?: string;
  title: string;
  description?: string;
  children?: JiraNode[];
}

export interface RequirementSession {
  id: string;
  rawInput: string;
  parsedData: ParsedRequirements | null;
  questions: ClarifyingQuestion[];
  answers: Record<string, string>;
  clarificationLog: Array<{ question: string; answer: string }>;
  status: BriefSessionStatus;
  jiraOutput: JiraNode | null;
  createdAt: number;
}
