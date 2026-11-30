import type { SetupForm, SetupRequest } from "@/lib/setup-types";

/*
 * The EXAONE key has a small daily quota, so the first questionnaire for a request is
 * de-duplicated (React dev mode runs effects twice) and kept in sessionStorage (reloads).
 */
const inflight = new Map<string, Promise<SetupForm>>();
const storageKey = (key: string) => `setup:${key}`;

async function post(req: SetupRequest): Promise<SetupForm> {
  let res: Response;
  try {
    res = await fetch("/api/setup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
    });
  } catch {
    throw new Error("서버에 연결하지 못했습니다.");
  }
  const data = (await res.json().catch(() => ({}))) as SetupForm & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `질문을 만들지 못했습니다. (HTTP ${res.status})`);
  return data;
}

export function loadInitialSetup(req: SetupRequest): Promise<SetupForm> {
  const key = JSON.stringify(req);
  const stored = sessionStorage.getItem(storageKey(key));
  if (stored) {
    try {
      return Promise.resolve(JSON.parse(stored) as SetupForm);
    } catch {
      sessionStorage.removeItem(storageKey(key));
    }
  }

  let p = inflight.get(key);
  if (!p) {
    p = post(req).then(
      (form) => {
        sessionStorage.setItem(storageKey(key), JSON.stringify(form));
        return form;
      },
      (e) => {
        inflight.delete(key); // allow a retry
        throw e;
      },
    );
    inflight.set(key, p);
  }
  return p;
}

/** Follow-up revision: never cached, every message is a new request. */
export function reviseSetup(req: SetupRequest, previous: SetupForm, feedback: string) {
  return post({ ...req, previous, feedback });
}
