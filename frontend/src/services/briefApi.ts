import { api } from './api';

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

export interface UploadResponse {
  sessionId: string;
  normalizedText: string;
}

export interface ProcessResponse {
  sessionId: string;
  status: BriefSessionStatus;
  parsedData: ParsedRequirements | null;
  questions: ClarifyingQuestion[];
}

export interface SessionSnapshot {
  sessionId: string;
  status: BriefSessionStatus;
  rawInput: string;
  parsedData: ParsedRequirements | null;
  questions: ClarifyingQuestion[];
  answers: Record<string, string>;
  jiraOutput: JiraNode | null;
}

export interface FinalResponse {
  sessionId: string;
  status: BriefSessionStatus;
  jira: JiraNode;
}

export async function uploadBriefInput(
  text: string,
  file?: File | null,
): Promise<UploadResponse> {
  if (file) {
    const fd = new FormData();
    const t = text.trim();
    if (t) fd.append('text', t);
    fd.append('file', file);
    const { data } = await api.post<UploadResponse>('/input/upload', fd);
    return data;
  }
  const { data } = await api.post<UploadResponse>('/input/upload', {
    text: text.trim(),
  });
  return data;
}

export async function processSession(sessionId: string): Promise<ProcessResponse> {
  const { data } = await api.post<ProcessResponse>(
    `/session/${sessionId}/process`,
  );
  return data;
}

export async function submitAnswer(
  sessionId: string,
  questionId: string,
  answer: string,
): Promise<ProcessResponse> {
  const { data } = await api.post<ProcessResponse>(
    `/session/${sessionId}/answer`,
    { questionId, answer },
  );
  return data;
}

export async function submitAnswersBatch(
  sessionId: string,
  answers: { questionId: string; answer: string }[],
): Promise<ProcessResponse> {
  const { data } = await api.post<ProcessResponse>(
    `/session/${sessionId}/answers`,
    { answers },
  );
  return data;
}

export async function getSessionSnapshot(
  sessionId: string,
): Promise<SessionSnapshot> {
  const { data } = await api.get<SessionSnapshot>(`/session/${sessionId}`);
  return data;
}

export async function getFinalJira(sessionId: string): Promise<FinalResponse> {
  const { data } = await api.get<FinalResponse>(`/session/${sessionId}/final`);
  return data;
}

export async function downloadBriefDocx(sessionId: string): Promise<void> {
  await downloadBriefExport(sessionId, 'docx');
}

export async function downloadBriefPdf(sessionId: string): Promise<void> {
  await downloadBriefExport(sessionId, 'pdf');
}

async function downloadBriefExport(
  sessionId: string,
  kind: 'docx' | 'pdf',
): Promise<void> {
  const path =
    kind === 'docx'
      ? `/session/${sessionId}/export-docx`
      : `/session/${sessionId}/export-pdf`;
  const mime =
    kind === 'docx'
      ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      : 'application/pdf';
  const ext = kind === 'docx' ? 'docx' : 'pdf';

  const res = await api.get(path, {
    responseType: 'blob',
    validateStatus: () => true,
    timeout: 120_000,
  });

  if (res.status >= 400) {
    let msg = `Export failed (${res.status})`;
    const errBlob = res.data as Blob;
    try {
      const t = await errBlob.text();
      const j = JSON.parse(t) as { message?: string | string[] };
      if (j.message != null) {
        msg = Array.isArray(j.message) ? j.message.join(', ') : String(j.message);
      }
    } catch {
      /* ignore */
    }
    throw new Error(msg);
  }

  const blob = new Blob([res.data], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `brief-${sessionId}.${ext}`;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
