"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { planLayouts } from "@/lib/deck-plan";
import { LAYOUT_LABEL, type DeckEvent, type DeckRequest } from "@/lib/deck-types";
import { clampCards, outlineToText, parseOutline, type Outline, type OutlineEvent, type OutlineRequest } from "@/lib/outline-types";
import type { SetupForm, SetupRequest } from "@/lib/setup-types";
import { saveChat, type ChatSnapshot } from "./chat-store";
import { TEMPLATES } from "@/lib/templates/data";
import type { Slide, Template, Theme } from "@/lib/templates/types";
import {
  ArrowUpIcon,
  BellIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CloseIcon,
  FileTextIcon,
  FolderOpenIcon,
  HomeOutlineIcon,
  MicIcon,
  PanelCollapseIcon,
  PanelExpandIcon,
  PlusIcon,
  StackIcon,
  ThumbDownIcon,
  ThumbUpIcon,
} from "../icons";
import SlideView from "../slides/SlideView";
import DeckPanel, { DeckActions, Presenter, type DeckDoc, type DeckState } from "./DeckPanel";
import PlanPanel, { type OutlineState } from "./PlanPanel";
import { loadInitialSetup, reviseSetup } from "./setup-client";
import SetupPanel, { type Answers, answerText, defaultAnswers, isComplete } from "./SetupPanel";
import Squiggle from "./Squiggle";
import { streamEvents } from "./stream-client";

type View = "setup" | "plan" | "deck";
type StepStatus = "running" | "done" | "error";

type Entry =
  | { kind: "template" }
  | { kind: "user"; text: string }
  | { kind: "event"; text: string; open?: View }
  | { kind: "assistant"; text: string; attach?: "plan" | "deck"; rate?: boolean }
  | { kind: "answers"; items: { label: string; a: string }[] }
  /** Live progress rows; their status comes from `steps` state. */
  | { kind: "steps"; ids: ("template" | "plan")[] }
  | { kind: "deckStep" };

const FORM_OPENED = "설정 양식 열림";
// only ever called from event handlers (timestamps for the elapsed-time counters)
const now = () => Date.now();

type Steps = Partial<Record<"template" | "plan" | "deck", StepStatus>>;

/**
 * A saved chat, made safe to show again: work that was still streaming when the page was
 * left is settled the same way the stop button settles it.
 */
function restore(snap: ChatSnapshot) {
  let log = snap.log as Entry[];
  const steps = { ...(snap.steps as Steps) };
  let outline = snap.outline as OutlineState | null;
  let deck = snap.deck as DeckState | null;
  let interrupted = false;

  if (outline && (outline.status === "thinking" || outline.status === "writing")) {
    interrupted = true;
    outline = outline.outline.cards.length
      ? { ...outline, status: "done" }
      : { ...outline, status: "error", error: "개요 작성이 중간에 멈췄어요. 다시 만들어 주세요." };
    steps.plan = outline.status === "done" ? "done" : "error";
  }
  if (deck) {
    if (deck.revising !== undefined) {
      interrupted = true;
      deck = { ...deck, revising: undefined };
    }
    if (deck.status === "thinking" || deck.status === "writing") {
      interrupted = true;
      const slides = deck.slides.filter(Boolean) as Slide[];
      deck = slides.length
        ? { ...deck, status: "done", slides, progress: null }
        : { ...deck, status: "error", error: "슬라이드 생성이 중간에 멈췄어요.", progress: null };
      steps.deck = deck.status === "done" ? "done" : "error";
    }
  }
  for (const k of Object.keys(steps) as (keyof Steps)[]) if (steps[k] === "running") steps[k] = "error";
  if (interrupted) {
    log = [...log, { kind: "assistant", text: "페이지를 떠나면서 진행 중이던 작업이 멈췄어요. 만들어 둔 부분까지 불러왔어요." }];
  }
  return { log, steps, outline, deck };
}

export default function ChatSession({
  request,
  template: chosen,
  chatId,
  resume,
}: {
  request: SetupRequest;
  template?: Template;
  /** Storage id of this chat (see chat-store). */
  chatId: string;
  /** Saved state to continue from, when reopening a chat from "최근 채팅". */
  resume?: ChatSnapshot | null;
}) {
  // frozen: a parent re-render must not re-run the (quota-limited) first request
  const [req] = useState(request);
  // without a chosen template the deck uses the first one; the chat only shows a card for a chosen one
  const template = chosen ?? TEMPLATES[0];
  const [restored] = useState(() => (resume ? restore(resume) : null));

  const [log, setLog] = useState<Entry[]>(
    () =>
      restored?.log ?? [
        ...(chosen ? [{ kind: "template" } as const] : []),
        { kind: "user", text: req.prompt },
      ],
  );
  const push = useCallback((...entries: Entry[]) => setLog((l) => [...l, ...entries]), []);

  const [form, setForm] = useState<SetupForm | null>(resume?.form ?? null);
  const [answers, setAnswers] = useState<Answers>((resume?.answers as Answers) ?? {});
  const [working, setWorking] = useState<string | null>(resume?.form ? null : "워크스페이스 설정하는 중");
  const [error, setError] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(resume?.panelOpen ?? true);
  const [collapsed, setCollapsed] = useState(resume?.collapsed ?? false);
  const [notify, setNotify] = useState<"off" | "on" | "dismissed">("off");
  const [view, setView] = useState<View>(resume?.view ?? "setup");
  const [steps, setSteps] = useState<Steps>(restored?.steps ?? {});

  const [outline, setOutline] = useState<OutlineState | null>(restored?.outline ?? null);
  const [deck, setDeck] = useState<DeckState | null>(restored?.deck ?? null);
  const [history, setHistory] = useState<{ past: DeckDoc[]; future: DeckDoc[] }>({ past: [], future: [] });
  const [selected, setSelected] = useState(resume?.selected ?? 0);
  const [presenting, setPresenting] = useState(false);

  // the address bar points at this chat, so a reload (or "최근 채팅") reopens it
  useEffect(() => {
    const url = `/chat?id=${encodeURIComponent(chatId)}`;
    if (window.location.pathname + window.location.search !== url) window.history.replaceState(null, "", url);
  }, [chatId]);

  // save the chat whenever it changes (debounced; streaming updates arrive many times a second)
  const [saveFailed, setSaveFailed] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => {
      const snap: ChatSnapshot = {
        v: 1,
        id: chatId,
        request: req,
        template: chosen?.slug,
        log,
        form,
        answers,
        view,
        steps,
        outline,
        deck,
        selected,
        panelOpen,
        collapsed,
      };
      setSaveFailed(!saveChat(snap, deck?.title || form?.title || req.prompt.slice(0, 80)));
    }, 400);
    return () => clearTimeout(t);
  }, [chatId, req, chosen, log, form, answers, view, steps, outline, deck, selected, panelOpen, collapsed]);

  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => abortRef.current?.abort(), []);
  /** Outline a revision started from, restored if that revision is stopped or fails. */
  const revisionBase = useRef<Outline | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // keep the newest message in view
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [log.length, working, error, form, collapsed, steps]);

  const notifyRef = useRef(notify);
  useEffect(() => {
    notifyRef.current = notify;
  }, [notify]);

  const answerList = (f: SetupForm) => f.questions.map((q) => ({ q: q.question, a: answerText(q, answers[q.id]) }));

  /* ---------------------------------------------------------------- 1. questionnaire */

  const applyForm = useCallback(
    (f: SetupForm, entries: Entry[]) => {
      setForm(f);
      setAnswers(defaultAnswers(f));
      setPanelOpen(true);
      setView("setup");
      setWorking(null);
      push(...entries);
      ping(notifyRef.current, `${f.docType} 방향 잡기`, "설정 양식이 준비됐어요.");
    },
    [push],
  );

  const [attempt, setAttempt] = useState(0);
  // a reopened chat that already has its questionnaire must not ask EXAONE again
  const [hadForm] = useState(Boolean(resume?.form));
  useEffect(() => {
    if (hadForm && attempt === 0) return;
    let alive = true;
    loadInitialSetup(req).then(
      (f) =>
        alive &&
        applyForm(f, [
          { kind: "event", text: FORM_OPENED, open: "setup" },
          { kind: "assistant", text: f.ack },
          { kind: "event", text: FORM_OPENED, open: "setup" },
          { kind: "assistant", text: "설문을 열어뒀어요. 답해 주시면 바로 개요를 만들게요." },
        ]),
      (e: Error) => {
        if (!alive) return;
        setWorking(null);
        setError(e.message);
      },
    );
    return () => {
      alive = false;
    };
  }, [req, attempt, applyForm, hadForm]);

  /* ---------------------------------------------------------------- 2. plan (outline) */

  const runOutline = async (feedback?: string) => {
    if (!form) return;
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;

    const expected = clampCards(req.cards);
    const base = feedback && outline?.status === "done" ? outline.outline : null;
    revisionBase.current = base;
    setView("plan");
    setPanelOpen(true);
    setOutline({ status: "thinking", outline: { title: "", cards: [] }, expected, startedAt: now() });
    setSteps((s) => ({ ...s, plan: "running" }));
    setWorking(null);

    let text = "";
    try {
      const body: OutlineRequest = {
        setup: req,
        docType: form.docType,
        answers: answerList(form),
        previous: base ? outlineToText(base) : undefined,
        feedback,
      };
      await streamEvents<OutlineEvent>(
        "/api/outline",
        body,
        (e) => {
          if (e.type !== "text") return;
          text += e.delta;
          const parsed = parseOutline(text);
          setOutline((o) => o && { ...o, status: "writing", outline: parsed });
        },
        ac.signal,
      );
      const final = parseOutline(text);
      if (final.cards.length === 0) throw new Error("EXAONE 응답을 개요 형식으로 해석하지 못했습니다.");
      setOutline((o) => o && { ...o, status: "done", outline: final });
      setSteps((s) => ({ ...s, plan: "done" }));
      push({
        kind: "assistant",
        text: feedback
          ? `요청하신 대로 개요를 고쳤어요. ${final.note ?? ""}`.trim()
          : `${final.cards.length}장짜리 개요를 만들었어요. ${final.note ?? "직접 가지고 계신 정보는 [ ] 표시로 비워 뒀어요."} 확인하시고 생성 버튼을 눌러 주세요.`,
        attach: "plan",
        rate: true,
      });
      ping(notifyRef.current, `${form.docType} 플랜`, "개요가 완성됐어요.");
    } catch (e) {
      if (ac.signal.aborted) return;
      const message = (e as Error).message;
      setOutline((o) => o && (base ? { ...o, status: "done", outline: base } : { ...o, status: "error", error: message }));
      setSteps((s) => ({ ...s, plan: base ? "done" : "error" }));
      push({ kind: "assistant", text: `개요를 ${base ? "고치지" : "만들지"} 못했어요. ${message}${base ? " 이전 개요를 그대로 두었어요." : ""}` });
    }
  };

  const makeOutline = () => {
    if (!form) return;
    push(
      { kind: "answers", items: form.questions.map((q) => ({ label: q.label || q.question, a: answerText(q, answers[q.id]) })) },
      { kind: "steps", ids: ["template", "plan"] },
    );
    // the template's structure is analysed on the spot (see the expandable step)
    setSteps((s) => ({ ...s, template: "done" }));
    void runOutline();
  };

  /* ---------------------------------------------------------------- 3. deck */

  const runDeck = async (revise?: { index: number; instruction: string }) => {
    if (!form || !outline) return;
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    const o = outline.outline;

    if (revise && deck) {
      setDeck((d) => d && { ...d, revising: revise.index });
      setWorking(`슬라이드 ${revise.index + 1} 다시 쓰는 중`);
    } else {
      const plan = planLayouts(template, o.cards.length);
      setDeck({
        status: "thinking",
        title: o.title || form.title,
        template: { slug: template.slug, title: template.title },
        theme: template.theme,
        layouts: plan.map((p) => p.layout),
        titles: o.cards.map((c) => c.title),
        slides: plan.map(() => null),
        progress: null,
        startedAt: now(),
      });
      setHistory({ past: [], future: [] });
      setSelected(0);
      setView("deck");
      setPanelOpen(true);
      setSteps((s) => ({ ...s, deck: "running" }));
    }

    const current = revise && deck ? (deck.slides.filter(Boolean) as Slide[]) : null;
    let produced = 0;
    const body: DeckRequest = {
      setup: { ...req, template: template.slug },
      docType: form.docType,
      answers: answerList(form),
      outline: o,
      revise: revise && current ? { ...revise, current: current[revise.index] } : undefined,
    };

    try {
      await streamEvents<DeckEvent>(
        "/api/deck",
        body,
        (e) => {
          if (revise) {
            if (e.type === "slide" && current) {
              const next = current.map((s, i) => (i === e.index ? e.slide : s));
              commitDeck({ theme: deck!.theme, slides: next });
            }
            return;
          }
          if (e.type === "slide") produced++;
          setDeck((d) => {
            if (!d) return d;
            switch (e.type) {
              case "start":
                return { ...d, theme: e.theme, layouts: e.layouts, template: e.template };
              case "progress":
                return { ...d, status: "writing", progress: { index: e.index, ratio: e.ratio } };
              case "slide": {
                const slides = [...d.slides];
                slides[e.index] = e.slide;
                return { ...d, status: "writing", slides, progress: null };
              }
              default:
                return d;
            }
          });
        },
        ac.signal,
      );
      setWorking(null);
      if (revise) {
        setDeck((d) => d && { ...d, revising: undefined });
        push({ kind: "assistant", text: `슬라이드 ${revise.index + 1}을(를) 요청대로 다시 썼어요. 마음에 들지 않으면 실행 취소로 되돌릴 수 있어요.` });
        return;
      }
      setDeck((d) => d && { ...d, status: "done", progress: null });
      setSteps((s) => ({ ...s, deck: "done" }));
      push({
        kind: "assistant",
        text: `"${template.title}" 템플릿의 구성과 디자인으로 슬라이드 ${produced}장을 만들었어요. [ ]로 비워 둔 곳은 직접 채워 주세요. 슬라이드를 선택하고 메시지를 보내면 그 슬라이드만 다시 써 드려요.`,
        attach: "deck",
        rate: true,
      });
      ping(notifyRef.current, o.title, "프레젠테이션이 완성됐어요.");
    } catch (e) {
      if (ac.signal.aborted) return;
      const message = (e as Error).message;
      setWorking(null);
      if (revise) {
        setDeck((d) => d && { ...d, revising: undefined });
        push({ kind: "assistant", text: `슬라이드를 고치지 못했어요. ${message}` });
        return;
      }
      setDeck((d) => d && { ...d, status: "error", error: message });
      setSteps((s) => ({ ...s, deck: "error" }));
      push({ kind: "assistant", text: `슬라이드를 만들지 못했어요. ${message}` });
    }
  };

  const generate = () => {
    push({ kind: "user", text: "생성" }, { kind: "deckStep" });
    void runDeck();
  };

  const commitDeck = (doc: DeckDoc) => {
    setDeck((d) => {
      if (!d) return d;
      setHistory((h) => ({ past: [...h.past, { theme: d.theme, slides: d.slides as Slide[] }], future: [] }));
      return { ...d, theme: doc.theme, slides: doc.slides };
    });
  };
  const undo = () => {
    const prev = history.past[history.past.length - 1];
    if (!prev || !deck) return;
    setHistory({ past: history.past.slice(0, -1), future: [{ theme: deck.theme, slides: deck.slides as Slide[] }, ...history.future] });
    setDeck({ ...deck, ...prev });
    setSelected((i) => Math.min(i, prev.slides.length - 1));
  };
  const redo = () => {
    const next = history.future[0];
    if (!next || !deck) return;
    setHistory({ past: [...history.past, { theme: deck.theme, slides: deck.slides as Slide[] }], future: history.future.slice(1) });
    setDeck({ ...deck, ...next });
    setSelected((i) => Math.min(i, next.slides.length - 1));
  };

  /* ---------------------------------------------------------------- stop / chat */

  const outlineBusy = outline?.status === "thinking" || outline?.status === "writing";
  const deckBusy = deck?.status === "thinking" || deck?.status === "writing" || deck?.revising !== undefined;

  const stop = () => {
    abortRef.current?.abort();
    setWorking(null);
    if (outlineBusy) {
      const base = revisionBase.current;
      setOutline((o) => {
        if (!o) return o;
        if (base) return { ...o, status: "done", outline: base };
        return o.outline.cards.length ? { ...o, status: "done" } : { ...o, status: "error", error: "개요 작성을 중지했습니다." };
      });
      setSteps((s) => ({ ...s, plan: base || outline?.outline.cards.length ? "done" : "error" }));
      push({ kind: "assistant", text: base ? "수정을 중지하고 이전 개요로 되돌렸어요." : "개요 작성을 중지했어요." });
    } else if (deck?.revising !== undefined) {
      setDeck((d) => d && { ...d, revising: undefined });
      push({ kind: "assistant", text: "슬라이드 수정을 중지했어요." });
    } else if (deckBusy) {
      setDeck((d) => {
        if (!d) return d;
        const slides = d.slides.filter(Boolean) as Slide[];
        return slides.length
          ? { ...d, status: "done", slides, progress: null }
          : { ...d, status: "error", error: "슬라이드 생성을 중지했습니다.", progress: null };
      });
      setSteps((s) => ({ ...s, deck: deck?.slides.some(Boolean) ? "done" : "error" }));
      push({ kind: "assistant", text: "슬라이드 생성을 중지했어요. 이미 만든 슬라이드는 남겨 두었어요." });
    }
  };

  const send = async (text: string) => {
    push({ kind: "user", text });
    if (!form) return;
    if (view === "deck" && deck?.status === "done") {
      void runDeck({ index: selected, instruction: text });
      return;
    }
    if (view === "plan" && outline?.status === "done") {
      void runOutline(text);
      return;
    }
    setError(null);
    setWorking("질문을 다시 만드는 중");
    try {
      const f = await reviseSetup(req, form, text);
      applyForm(f, [
        { kind: "event", text: "설정 양식 업데이트됨", open: "setup" },
        { kind: "assistant", text: f.ack },
      ]);
    } catch (e) {
      setWorking(null);
      push({ kind: "assistant", text: `요청을 처리하지 못했어요. ${(e as Error).message}` });
    }
  };

  const askAgent = (i: number) => {
    setSelected(i);
    setCollapsed(false);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const open = (v: View) => {
    setView(v);
    setPanelOpen(true);
  };

  /* ---------------------------------------------------------------- render */

  const split = Boolean(form && panelOpen);
  const title = form?.title ?? "제목 없는 채팅";
  const deckSlides = (deck?.slides.filter(Boolean) as Slide[] | undefined) ?? [];
  const placeholder = !form
    ? ""
    : view === "deck" && deck?.status === "done"
      ? `슬라이드 ${selected + 1} 수정 요청을 보내보세요`
      : view === "plan" && outline?.status === "done"
        ? "개요 수정 요청을 보내보세요"
        : "에이전트에게 메시지를 보내보세요";

  return (
    <div className="flex h-dvh overflow-hidden bg-[#f9fafd] text-[#1b2240]">
      {/* chat column */}
      {split && collapsed ? (
        <aside className="flex w-[64px] shrink-0 flex-col items-center gap-3 pt-3">
          <HomeLink />
          <button
            onClick={() => setCollapsed(false)}
            aria-label="채팅 펼치기"
            className="grid size-10 place-items-center rounded-full text-[#4b5163] hover:bg-[#eef1f6]"
          >
            <PanelExpandIcon size={20} />
          </button>
        </aside>
      ) : (
        <section className={`flex min-h-0 flex-col ${split ? "w-[440px] shrink-0" : "min-w-0 flex-1"}`}>
          <header className="flex h-[60px] shrink-0 items-center gap-3 px-4">
            <HomeLink bordered={!split} />
            <h1 className="min-w-0 flex-1 truncate text-[18px] font-bold text-[#2b3250]">{title}</h1>
            {split && (
              <button
                onClick={() => setCollapsed(true)}
                aria-label="채팅 접기"
                className="grid size-10 place-items-center rounded-full text-[#4b5163] hover:bg-[#eef1f6]"
              >
                <PanelCollapseIcon size={20} />
              </button>
            )}
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className={`mx-auto flex flex-col gap-4 py-6 ${split ? "px-5" : "max-w-[980px] px-6"}`}>
              {log.map((e, i) => (
                <LogEntry
                  key={i}
                  entry={e}
                  template={chosen}
                  layoutTemplate={template}
                  compact={split}
                  steps={steps}
                  planCount={outline?.status === "done" ? outline.outline.cards.length : clampCards(req.cards)}
                  outline={outline?.outline}
                  deck={deck}
                  deckSlides={deckSlides}
                  onOpen={form ? open : undefined}
                />
              ))}
              {working && <Working label={working} />}
              {error && (
                <div className="rounded-2xl border border-[#f3d0d0] bg-[#fff6f6] px-5 py-4 text-[15.5px] text-[#9b2c2c]">
                  {error}
                  <button
                    onClick={() => {
                      setError(null);
                      setWorking("워크스페이스 설정하는 중");
                      setAttempt((a) => a + 1);
                    }}
                    className="ml-3 rounded-full border border-[#e8b4b4] bg-white px-3 py-1 text-[14px] font-medium hover:bg-[#fff0f0]"
                  >
                    다시 시도
                  </button>
                </div>
              )}
              <div ref={endRef} />
            </div>
          </div>

          <div className={`shrink-0 pb-4 ${split ? "px-1" : "mx-auto w-full max-w-[1040px] px-6"}`}>
            {split && notify !== "dismissed" && (
              <NotifyBar
                on={notify === "on"}
                onEnable={async () => {
                  if (!("Notification" in window)) return;
                  const p = await Notification.requestPermission();
                  if (p === "granted") setNotify("on");
                }}
                onDismiss={() => setNotify("dismissed")}
              />
            )}
            {saveFailed && (
              <p className="mb-2 px-2 text-[13.5px] text-[#9b2c2c]">
                브라우저 저장 공간이 가득 차서 이 채팅을 저장하지 못했어요. 최근 채팅에서 오래된 채팅을 지워 주세요.
              </p>
            )}
            <Composer
              inputRef={inputRef}
              disabled={Boolean(working) || !form || outlineBusy || deckBusy}
              placeholder={placeholder}
              onSend={send}
              onStop={outlineBusy || deckBusy ? stop : undefined}
            />
          </div>
        </section>
      )}

      {/* right panel */}
      {split && form && (
        <section className="flex min-w-0 flex-1 flex-col py-1.5 pr-3">
          <div className="flex h-[58px] shrink-0 items-center gap-2">
            <StepMenu
              view={view}
              label={view === "deck" ? (deck?.title ?? "") : view === "plan" ? "플랜" : `${form.docType} 방향 잡기 · 설정`}
              thumb={view === "deck" && deckSlides[0] && deck ? { slide: deckSlides[0], theme: deck.theme } : undefined}
              busy={(view === "plan" && outlineBusy) || (view === "deck" && deckBusy)}
              hasPlan={Boolean(outline)}
              hasDeck={Boolean(deck)}
              onSelect={setView}
            />
            {view === "deck" && deck && (
              <DeckActions
                deck={deck}
                current={selected}
                onTheme={(t: Theme) => commitDeck({ theme: t, slides: deckSlides })}
                onPresent={() => setPresenting(true)}
              />
            )}
            <Avatar className="ml-auto" />
          </div>
          {view === "deck" && deck ? (
            <DeckPanel
              deck={deck}
              selected={Math.min(selected, Math.max(deckSlides.length - 1, 0))}
              onSelect={setSelected}
              onChange={commitDeck}
              onUndo={undo}
              onRedo={redo}
              canUndo={history.past.length > 0}
              canRedo={history.future.length > 0}
              onAgent={askAgent}
              onStop={stop}
            />
          ) : view === "plan" && outline ? (
            <PlanPanel
              state={outline}
              onEdit={(o) => setOutline((s) => s && { ...s, outline: o })}
              onRegenerate={() => {
                push({ kind: "event", text: "개요 다시 작성" });
                void runOutline();
              }}
              onGenerate={generate}
              generating={deckBusy}
              onClose={() => setPanelOpen(false)}
            />
          ) : (
            <SetupPanel
              form={form}
              answers={answers}
              onChange={setAnswers}
              onClose={() => setPanelOpen(false)}
              onSubmit={makeOutline}
              canSubmit={isComplete(form, answers) && !working && !deckBusy}
              busy={outlineBusy}
            />
          )}
        </section>
      )}

      {!split && <Avatar className="fixed right-4 top-2.5" />}

      {presenting && deck && deckSlides.length > 0 && (
        <Presenter slides={deckSlides} theme={deck.theme} start={Math.min(selected, deckSlides.length - 1)} onClose={() => setPresenting(false)} />
      )}

      <button
        aria-label="도움말"
        className="fixed bottom-5 right-6 z-30 grid size-12 place-items-center rounded-full border border-[#e4e7ee] bg-white text-[22px] shadow-[0_4px_14px_rgba(20,30,60,0.15)] transition hover:bg-[#f4f6fa]"
      >
        ?
      </button>
    </div>
  );
}

/* ================================================================== pieces */

function ping(setting: "off" | "on" | "dismissed", title: string, body: string) {
  if (setting === "on" && document.hidden && "Notification" in window && Notification.permission === "granted") {
    new Notification(title, { body });
  }
}

function HomeLink({ bordered = false }: { bordered?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="홈"
      className={`grid size-10 shrink-0 place-items-center rounded-full text-[#2b3250] transition hover:bg-[#eef1f6] ${
        bordered ? "border border-[#e4e7ee] bg-white" : ""
      }`}
    >
      <HomeOutlineIcon size={20} />
    </Link>
  );
}

function Avatar({ className = "" }: { className?: string }) {
  return (
    <span
      aria-label="내 계정"
      className={`grid size-11 shrink-0 place-items-center rounded-full bg-[#4a5bd4] text-[16px] font-semibold text-white ring-2 ring-[#f0603a] ${className}`}
    >
      나
    </span>
  );
}

function LogEntry({
  entry,
  template,
  layoutTemplate,
  compact,
  steps,
  planCount,
  outline,
  deck,
  deckSlides,
  onOpen,
}: {
  entry: Entry;
  /** The template the user picked (none when starting from the home prompt). */
  template?: Template;
  /** The template whose structure the deck follows. */
  layoutTemplate: Template;
  compact: boolean;
  steps: Partial<Record<"template" | "plan" | "deck", StepStatus>>;
  /** How many slides the plan has (or will have). */
  planCount: number;
  outline?: Outline;
  deck: DeckState | null;
  deckSlides: Slide[];
  onOpen?: (view: View) => void;
}) {
  switch (entry.kind) {
    case "template":
      return template ? <TemplateCard template={template} compact={compact} /> : null;
    case "user":
      return (
        <p className="max-w-[85%] self-end whitespace-pre-wrap rounded-2xl border border-[#d3def3] bg-[#edf2fc] px-6 py-4 text-[18px] leading-relaxed">
          {entry.text}
        </p>
      );
    case "event":
      return (
        <p className="flex items-center gap-2.5 text-[16px] text-[#6b7183]">
          <FolderOpenIcon size={19} />
          {entry.text}
          {entry.open && onOpen && (
            <button onClick={() => onOpen(entry.open!)} className="text-[14.5px] font-medium text-[#3a5bc7] hover:underline">
              열기
            </button>
          )}
        </p>
      );
    case "assistant":
      return <AssistantMessage entry={entry} outline={outline} deck={deck} deckSlides={deckSlides} onOpen={onOpen} />;
    case "answers":
      return (
        <dl className="max-w-[85%] self-end rounded-2xl border border-[#d3def3] bg-[#edf2fc] px-6 py-4">
          {entry.items.map((it) => (
            <div key={it.label} className="mb-3 last:mb-0">
              <dt className="text-[17px] font-bold">{it.label}</dt>
              <dd className="mt-0.5 text-[16.5px]">{it.a}</dd>
            </div>
          ))}
        </dl>
      );
    case "steps":
      return (
        <div className="flex flex-col">
          {entry.ids.map((id, k) => {
            const status = steps[id];
            if (!status) return null;
            const last = k === entry.ids.length - 1 || !steps[entry.ids[k + 1]];
            return id === "template" ? (
              <TemplateStep key={id} template={layoutTemplate} chosen={Boolean(template)} status={status} cards={planCount} last={last} />
            ) : (
              <StepRow
                key={id}
                status={status}
                last={last}
                label={status === "running" ? "플랜 문서 작성하는 중..." : status === "done" ? "플랜 문서 생성됨" : "플랜 문서를 만들지 못함"}
              />
            );
          })}
        </div>
      );
    case "deckStep": {
      const status = steps.deck;
      if (!status) return null;
      const name = deck?.title ?? "프레젠테이션";
      return (
        <StepRow
          status={status}
          last
          label={status === "running" ? `"${name}" 생성하는 중…` : status === "done" ? `"${name}" 생성됨` : `"${name}" 생성 중지됨`}
        />
      );
    }
  }
}

function StepRow({
  status,
  label,
  last,
  expandable,
  open,
  onToggle,
}: {
  status: StepStatus;
  label: string;
  last: boolean;
  expandable?: boolean;
  open?: boolean;
  onToggle?: () => void;
}) {
  return (
    <div className="flex items-center gap-2.5 py-1.5">
      <span className="relative grid w-6 shrink-0 place-items-center">
        {status === "running" ? (
          <Squiggle width={24} />
        ) : (
          <CheckCircleIcon size={20} className={status === "error" ? "text-[#c0392b]" : "text-[#6b7183]"} />
        )}
        {!last && <span className="absolute top-7 h-5 w-px bg-[#d5dae3]" />}
      </span>
      <span
        className={`min-w-0 flex-1 text-[16.5px] leading-snug ${
          status === "running" ? "bg-linear-to-r from-[#5b9cf5] to-[#1d4fd8] bg-clip-text font-semibold text-transparent" : "text-[#4b5163]"
        }`}
      >
        {label}
      </span>
      {expandable && (
        <button onClick={onToggle} aria-expanded={open} aria-label="자세히" className="rounded-full p-1 text-[#6b7183] hover:bg-[#eef1f6]">
          <ChevronDownIcon size={18} className={`transition ${open ? "rotate-180" : ""}`} />
        </button>
      )}
    </div>
  );
}

/** "선택한 템플릿 준비됨" with the analysed structure (layout per card) behind a toggle. */
function TemplateStep({
  template,
  chosen,
  status,
  cards,
  last,
}: {
  template: Template;
  chosen: boolean;
  status: StepStatus;
  cards: number;
  last: boolean;
}) {
  const [open, setOpen] = useState(true);
  const plan = planLayouts(template, Math.max(cards, 2));
  return (
    <div>
      <StepRow
        status={status}
        last={last && !open}
        label={`${chosen ? "선택한" : "기본"} "${template.title}" 템플릿 준비됨`}
        expandable
        open={open}
        onToggle={() => setOpen((o) => !o)}
      />
      {open && (
        <div className="mb-2 ml-3 border-l border-[#d5dae3] pl-5">
          <TemplateCard template={template} compact />
          <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#6b7183]">
            구조: {plan.map((p) => LAYOUT_LABEL[p.layout]).join(" → ")}
            <br />
            글꼴·색상: {FONT_NAME[template.theme.heading]} 제목 · 강조색{" "}
            <span className="inline-block size-3 translate-y-0.5 rounded-sm" style={{ background: template.theme.accent }} />
          </p>
        </div>
      )}
    </div>
  );
}

const FONT_NAME: Record<Theme["heading"], string> = {
  sans: "고딕",
  serif: "명조",
  hand: "손글씨",
  display: "굵은 디스플레이",
};

function AssistantMessage({
  entry,
  outline,
  deck,
  deckSlides,
  onOpen,
}: {
  entry: Extract<Entry, { kind: "assistant" }>;
  outline?: Outline;
  deck: DeckState | null;
  deckSlides: Slide[];
  onOpen?: (view: View) => void;
}) {
  const [rating, setRating] = useState<"up" | "down" | null>(null);
  return (
    <div>
      <div className="rounded-2xl border border-[#e4e7ee] bg-white px-6 py-4">
        <p className="text-[17px] leading-relaxed">{entry.text}</p>
        {entry.attach === "plan" && outline && (
          <button
            onClick={() => onOpen?.("plan")}
            className="mt-3 flex w-full items-center gap-3.5 rounded-xl border border-[#dfe3eb] p-3 text-left hover:bg-[#f7f8fb]"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-[#eef3ff] text-[#3a5bc7]">
              <FileTextIcon size={22} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[16.5px] font-bold">{outline.title || "개요"}</span>
              <span className="block text-[14.5px] text-[#4b5163]">{outline.cards.length}개의 슬라이드로 구성된 개요</span>
            </span>
            <ChevronRightIcon size={20} className="text-[#3a5bc7]" />
          </button>
        )}
        {entry.attach === "deck" && deck && deckSlides[0] && (
          <button
            onClick={() => onOpen?.("deck")}
            className="mt-3 block w-full overflow-hidden rounded-xl border border-[#dfe3eb] text-left hover:shadow-md"
          >
            <SlideView slide={deckSlides[0]} theme={deck.theme} />
            <span className="block px-4 py-3">
              <span className="block truncate text-[16.5px] font-bold">{deck.title}</span>
              <span className="block text-[14.5px] text-[#6b7183]">프레젠테이션 · 슬라이드 {deckSlides.length}장</span>
            </span>
          </button>
        )}
      </div>
      {entry.rate && (
        <div className="mt-2 flex gap-2">
          {(["down", "up"] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRating((x) => (x === r ? null : r))}
              aria-label={r === "up" ? "좋아요" : "별로예요"}
              aria-pressed={rating === r}
              className={`grid size-9 place-items-center rounded-full border transition ${
                rating === r ? "border-[#2f6fe0] bg-[#eef4ff] text-[#2f6fe0]" : "border-[#e1e4eb] text-[#4b5163] hover:bg-[#f4f6fa]"
              }`}
            >
              {r === "up" ? <ThumbUpIcon size={16} /> : <ThumbDownIcon size={16} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function TemplateCard({ template, compact }: { template: Template; compact: boolean }) {
  return (
    <div className="flex self-end overflow-hidden rounded-2xl border border-[#e1e4eb] bg-white shadow-[0_1px_2px_rgba(20,30,60,0.05)]">
      <div className={compact ? "w-[150px]" : "w-[172px]"}>
        <SlideView slide={template.slides[0]} theme={template.theme} eager />
      </div>
      <div className="flex min-w-[180px] flex-col justify-center gap-1 px-5">
        <p className="max-w-[240px] truncate text-[18px] font-semibold">{template.title}</p>
        <p className="flex items-center gap-1.5 text-[16px] text-[#8b3fe0]">
          <StackIcon size={18} />
          템플릿
        </p>
      </div>
    </div>
  );
}

function Working({ label }: { label: string }) {
  return (
    <p role="status" className="flex items-center gap-4 py-2">
      <Squiggle />
      <span className="bg-linear-to-r from-[#5b9cf5] to-[#1d4fd8] bg-clip-text text-[18px] font-semibold text-transparent">{label}</span>
    </p>
  );
}

function NotifyBar({ on, onEnable, onDismiss }: { on: boolean; onEnable: () => void; onDismiss: () => void }) {
  return (
    <div className="-mb-4 flex items-center gap-3 rounded-t-[22px] bg-[#eceef2] px-5 pb-6 pt-3 text-[15.5px]">
      <BellIcon size={18} />
      <span className="flex-1">{on ? "알림이 켜졌습니다. 작업이 끝나면 알려 드릴게요." : "작업이 준비되면 알림을 보내 드립니다."}</span>
      {!on && (
        <button onClick={onEnable} className="rounded-full bg-white px-3.5 py-1 text-[14.5px] font-semibold hover:bg-[#f7f8fb]">
          켜기
        </button>
      )}
      <button onClick={onDismiss} aria-label="알림 안내 닫기" className="rounded-full p-1 text-[#4b5163] hover:bg-white/70">
        <CloseIcon size={16} />
      </button>
    </div>
  );
}

function Composer({
  inputRef,
  disabled,
  placeholder,
  onSend,
  onStop,
}: {
  inputRef: RefObject<HTMLTextAreaElement | null>;
  disabled: boolean;
  placeholder: string;
  onSend: (text: string) => void;
  /** While something can be cancelled, the send button becomes a stop button. */
  onStop?: () => void;
}) {
  const [text, setText] = useState("");
  const canSend = !disabled && text.trim().length > 0;
  const submit = () => {
    if (!canSend) return;
    onSend(text.trim());
    setText("");
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="relative rounded-[30px] border-2 border-[#d9e5f7] bg-white px-5 pb-4 pt-4 shadow-[0_0_0_4px_rgba(214,228,250,0.35)] focus-within:border-[#b7cdf2]"
    >
      <textarea
        ref={inputRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          // Enter sends, Shift+Enter breaks the line; ignore Enter while a Korean IME is composing
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder={placeholder}
        rows={2}
        aria-label="메시지"
        className="w-full resize-none bg-transparent text-[18px] leading-relaxed outline-none placeholder:text-[#9aa0ae]"
      />
      <div className="mt-2 flex items-center">
        <button
          type="button"
          aria-label="첨부"
          className="grid size-12 place-items-center rounded-full border border-[#e1e4eb] text-[#4b5163] transition hover:bg-[#f4f6fa]"
        >
          <PlusIcon size={22} />
        </button>
        <button
          type="button"
          aria-label="음성 입력"
          className="ml-auto grid size-12 place-items-center rounded-full border border-[#e1e4eb] text-[#4b5163] transition hover:bg-[#f4f6fa]"
        >
          <MicIcon size={20} />
        </button>
        {onStop ? (
          <button
            type="button"
            onClick={onStop}
            aria-label="중지"
            className="ml-2.5 grid size-12 place-items-center rounded-full bg-[#1d4fd8] text-white transition hover:bg-[#1a45bd]"
          >
            <span className="size-3.5 rounded-[3px] bg-white" />
          </button>
        ) : (
          <button
            type="submit"
            aria-label="보내기"
            disabled={!canSend}
            className={`ml-2.5 grid size-12 place-items-center rounded-full transition ${
              canSend ? "bg-[#1b2240] text-white hover:bg-[#2b3460]" : "bg-[#e2e4e9] text-[#8a90a2]"
            }`}
          >
            <ArrowUpIcon size={22} strokeWidth={2} />
          </button>
        )}
      </div>
    </form>
  );
}

function DocGlyph() {
  return (
    <svg width="44" height="28" viewBox="0 0 44 28" aria-hidden="true" className="shrink-0">
      <rect x="1" y="1" width="42" height="26" rx="4" fill="#f4f6fa" stroke="#8a90a2" strokeWidth="1.4" />
      <path d="M7 8h14M7 12.5h22M7 17h18M29 20.5h8" stroke="#6b7183" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function StepMenu({
  view,
  label,
  thumb,
  busy,
  hasPlan,
  hasDeck,
  onSelect,
}: {
  view: View;
  label: string;
  thumb?: { slide: Slide; theme: Theme };
  busy: boolean;
  hasPlan: boolean;
  hasDeck: boolean;
  onSelect: (v: View) => void;
}) {
  const [open, setOpen] = useState(false);
  const steps: { id: View; label: string; enabled: boolean }[] = [
    { id: "setup", label: "방향 잡기 · 설정", enabled: true },
    { id: "plan", label: "플랜", enabled: hasPlan },
    { id: "deck", label: "프레젠테이션", enabled: hasDeck },
  ];

  return (
    <div className="relative min-w-0">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex h-[48px] max-w-[560px] items-center gap-3 rounded-xl border border-[#e4e7ee] bg-white px-3 shadow-[0_1px_3px_rgba(20,30,60,0.06)] hover:bg-[#fafbfd]"
      >
        {thumb ? (
          <span className="w-[52px] shrink-0 overflow-hidden rounded ring-1 ring-black/10">
            <SlideView slide={thumb.slide} theme={thumb.theme} />
          </span>
        ) : (
          <DocGlyph />
        )}
        <span className="truncate text-[18px] font-bold">{label}</span>
        {busy && <Squiggle width={40} />}
        <ChevronDownIcon size={18} className={`ml-4 shrink-0 text-[#6b7183] transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <ul
            role="menu"
            className="absolute left-0 top-[54px] z-50 w-full min-w-[300px] rounded-xl border border-[#e4e7ee] bg-white p-1.5 shadow-[0_12px_32px_rgba(20,30,60,0.16)]"
          >
            {steps.map((st, i) => (
              <li key={st.id}>
                <button
                  role="menuitem"
                  disabled={!st.enabled}
                  onClick={() => {
                    onSelect(st.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[16px] disabled:opacity-40 ${
                    st.id === view ? "bg-[#eef4ff] font-semibold text-[#1d5bd8]" : "hover:bg-[#f4f6fa]"
                  }`}
                >
                  <span className="grid size-6 place-items-center rounded-md bg-[#eef1f6] text-[13px] font-semibold text-[#4b5163]">{i + 1}</span>
                  {st.label}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
