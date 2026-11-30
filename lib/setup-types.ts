/** Shared (client + server) types for the "방향 잡기 · 설정" questionnaire. */

/** `label` is a 2–8 character heading for the chat summary, e.g. "키오스크 종류". */
export type SetupQuestion = { id: string; label?: string; question: string; options: string[] };

export type SetupForm = {
  /** Short noun for the deliverable, e.g. "제안서". Drives the "<docType> 방향 잡기" header. */
  docType: string;
  /** Chat title, a cleaned-up version of the user's topic. */
  title: string;
  /** First assistant reply, e.g. "한국어 제안서로 진행할게요. 먼저 몇 가지만 여쭤볼게요." */
  ack: string;
  questions: SetupQuestion[];
};

export type SetupRequest = {
  prompt: string;
  template?: string;
  format?: string;
  cards?: number;
  language?: string;
  /** Follow-up chat message asking to revise the questions. */
  feedback?: string;
  previous?: SetupForm;
};

export const LANGUAGES = ["한국어", "English", "日本語"] as const;
