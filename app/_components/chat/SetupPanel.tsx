"use client";

import { useEffect, useRef } from "react";
import type { SetupForm, SetupQuestion } from "@/lib/setup-types";
import { ClipboardIcon, CloseIcon, PencilIcon } from "../icons";
import Squiggle from "./Squiggle";

/** Per question: index of the chosen option, or "other" with free text. */
export type Answer = { choice: number | "other"; other: string };
export type Answers = Record<string, Answer>;

export const defaultAnswers = (form: SetupForm): Answers =>
  Object.fromEntries(form.questions.map((q) => [q.id, { choice: 0, other: "" }]));

export const isComplete = (form: SetupForm, answers: Answers) =>
  form.questions.every((q) => {
    const a = answers[q.id];
    return a && (a.choice !== "other" || a.other.trim().length > 0);
  });

export const answerText = (q: SetupQuestion, a?: Answer) =>
  !a ? q.options[0] : a.choice === "other" ? a.other.trim() : q.options[a.choice];

export default function SetupPanel({
  form,
  answers,
  onChange,
  onClose,
  onSubmit,
  canSubmit,
  busy = false,
}: {
  form: SetupForm;
  answers: Answers;
  onChange: (a: Answers) => void;
  onClose: () => void;
  onSubmit: () => void;
  canSubmit: boolean;
  /** An outline is being written: the action shows progress instead. */
  busy?: boolean;
}) {
  const set = (id: string, patch: Partial<Answer>) => onChange({ ...answers, [id]: { ...answers[id], ...patch } });

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#e4e7ee] bg-white shadow-[0_2px_10px_rgba(20,30,60,0.06)]">
      <header className="flex h-[72px] shrink-0 items-center gap-3 border-b border-[#eceef3] px-5">
        <span className="text-[#3a5bc7]">
          <ClipboardIcon size={22} />
        </span>
        <h2 className="text-[20px] font-bold">설정</h2>
        <button
          onClick={onClose}
          aria-label="설정 닫기"
          className="ml-auto grid size-10 place-items-center rounded-full text-[#1b2240] hover:bg-[#f2f4f8]"
        >
          <CloseIcon size={20} />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[880px] px-8 pb-32 pt-10">
          <p className="text-[17px] text-[#6b7183]">몇 가지만 알려주시면 맞춤 개요를 만들어 드릴게요.</p>
          <div className="mt-8 space-y-7">
            {form.questions.map((q) => (
              <QuestionCard key={q.id} question={q} answer={answers[q.id]} onChange={(p) => set(q.id, p)} />
            ))}
          </div>
        </div>
      </div>

      {/* floating action */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center bg-linear-to-t from-white via-white/90 to-transparent pb-6 pt-10">
        <button
          onClick={onSubmit}
          disabled={!canSubmit || busy}
          aria-busy={busy}
          className={`pointer-events-auto relative flex h-[60px] items-center gap-3 overflow-hidden rounded-full bg-linear-to-r from-[#0b2566] via-[#1f4fa8] to-[#7bb8f2] px-24 text-[22px] font-bold text-white shadow-[0_8px_24px_rgba(20,60,150,0.25)] transition hover:brightness-110 disabled:hover:brightness-100 ${
            busy ? "" : "disabled:opacity-50"
          }`}
        >
          {busy && (
            <span
              aria-hidden="true"
              className="progress-indeterminate absolute inset-y-0 left-0 w-1/3 bg-linear-to-r from-transparent via-white/25 to-transparent"
            />
          )}
          {busy ? (
            <>
              <span className="rounded-full bg-white/90 px-1">
                <Squiggle width={44} />
              </span>
              개요 작성 중
            </>
          ) : (
            <>
              <PencilIcon size={24} />
              개요 만들기
            </>
          )}
        </button>
      </div>
    </div>
  );
}

function QuestionCard({
  question,
  answer,
  onChange,
}: {
  question: SetupQuestion;
  answer?: Answer;
  onChange: (p: Partial<Answer>) => void;
}) {
  const choice = answer?.choice ?? 0;
  const otherRef = useRef<HTMLInputElement>(null);
  const otherSelected = choice === "other";

  useEffect(() => {
    if (otherSelected) otherRef.current?.focus();
  }, [otherSelected]);

  const row = (selected: boolean) =>
    `flex w-full items-center gap-4 rounded-xl px-5 py-3.5 text-left text-[17.5px] transition ${
      selected ? "bg-[#eef4ff] text-[#1d5bd8]" : "text-[#1b2240] hover:bg-[#f7f8fb]"
    }`;
  const badge = (selected: boolean) =>
    `grid size-8 shrink-0 place-items-center rounded-md text-[14px] font-semibold ${
      selected ? "bg-[#1d5bd8] text-white" : "bg-[#f0f1f4] text-[#4b5163]"
    }`;

  return (
    <fieldset className="rounded-2xl border border-[#e4e7ee] px-2 pb-3 pt-1">
      <legend className="sr-only">{question.question}</legend>
      <p aria-hidden="true" className="px-4 pb-3 pt-5 text-[19.5px] font-bold">
        {question.question}
      </p>
      <div role="radiogroup" aria-label={question.question} className="divide-y divide-[#eef0f4]">
        {question.options.map((o, i) => {
          const selected = choice === i;
          return (
            <div key={o} className="py-0.5">
              <button role="radio" aria-checked={selected} onClick={() => onChange({ choice: i })} className={row(selected)}>
                <span className={badge(selected)}>{i + 1}</span>
                {o}
              </button>
            </div>
          );
        })}
        <div className="py-0.5">
          {otherSelected ? (
            <div className={row(true)}>
              <span className={badge(true)}>
                <PencilIcon size={15} />
              </span>
              <input
                ref={otherRef}
                value={answer?.other ?? ""}
                onChange={(e) => onChange({ other: e.target.value })}
                placeholder="직접 입력해 주세요"
                aria-label={`${question.question} — 기타 답변`}
                className="min-w-0 flex-1 bg-transparent text-[#1b2240] outline-none placeholder:text-[#8aa4d8]"
              />
            </div>
          ) : (
            <button role="radio" aria-checked={false} onClick={() => onChange({ choice: "other" })} className={row(false)}>
              <span className={`${badge(false)} text-[#6b7183]`}>
                <PencilIcon size={15} />
              </span>
              <span className="text-[#6b7183]">기타...</span>
            </button>
          )}
        </div>
      </div>
    </fieldset>
  );
}
