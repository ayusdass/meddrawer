"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Scan } from "@/lib/account";
import type { BoxEntry } from "@/lib/box";
import { messageOf, request } from "@/lib/request";
import { AccountPanel } from "./AccountPanel";

type Person = { name: string | null; email: string | null };
type State = { signIn: boolean; user: Person | null; box: BoxEntry[]; scans: Scan[] };
export type NewItem = { medicineId: number; expiry: string | null; photo: Blob | null };

type Account = State & {
  ready: boolean;
  /** Runs a change on the server, then loads the account again. Returns an error message, or null. */
  change: (work: () => Promise<unknown>) => Promise<string | null>;
  save: (item: NewItem) => Promise<string | null>;
  openPanel: () => void;
};

const EMPTY: State = { signIn: false, user: null, box: [], scans: [] };
const Context = createContext<Account | null>(null);
export const useAccount = () => useContext(Context)!;

const WAITING = "save-after-sign-in";

export function formFor({ medicineId, expiry, photo }: NewItem): FormData {
  const form = new FormData();
  form.set("medicineId", String(medicineId));
  if (expiry) form.set("expiry", expiry);
  if (photo) form.set("photo", photo, "strip.jpg");
  return form;
}
const saveItem = (item: NewItem) => request("/api/box", { method: "POST", body: formFor(item) });

const asText = (photo: Blob) =>
  new Promise<string>((done) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.readAsDataURL(photo);
  });
function asBlob(text: string): Blob {
  const bytes = Uint8Array.from(atob(text.split(",")[1]), (letter) => letter.charCodeAt(0));
  return new Blob([bytes], { type: "image/jpeg" });
}

/** Signing in leaves the page, so what was about to be saved waits in this tab. */
async function wait({ photo, ...item }: NewItem) {
  sessionStorage.setItem(WAITING, JSON.stringify({ ...item, photo: photo && (await asText(photo)) }));
}
function takeWaiting(): NewItem | null {
  const text = sessionStorage.getItem(WAITING);
  sessionStorage.removeItem(WAITING);
  if (!text) return null;
  const { photo, ...item } = JSON.parse(text);
  return { ...item, photo: photo && asBlob(photo) };
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(EMPTY);
  const [ready, setReady] = useState(false);
  const [panel, setPanel] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(async () => {
    const next = await request<State>("/api/account");
    setState(next);
    return next;
  }, []);

  const change = useCallback(
    async (work: () => Promise<unknown>) => {
      try {
        await work();
        await load();
        return null;
      } catch (error) {
        return messageOf(error);
      }
    },
    [load],
  );

  useEffect(() => {
    const failed = new URLSearchParams(location.search).get("sign-in") === "failed";
    if (failed) history.replaceState(null, "", "/");
    void (async () => {
      try {
        const { user } = await load();
        const waiting = user && takeWaiting();
        if (waiting) {
          const error = await change(() => saveItem(waiting));
          if (error) setProblem(error);
          else document.getElementById("box")?.scrollIntoView();
        } else if (failed) {
          setProblem("Sign-in did not work. Try again.");
          setPanel(true);
        }
      } catch {
        // The scanner works without an account, so a failure here stays quiet.
      } finally {
        setReady(true);
      }
    })();
  }, [load, change]);

  async function save(item: NewItem) {
    if (state.user) return change(() => saveItem(item));
    await wait(item);
    setPanel(true);
    return null;
  }

  function closePanel() {
    setPanel(false);
    setProblem(null);
    if (!state.user) sessionStorage.removeItem(WAITING);
  }

  return (
    <Context value={{ ...state, ready, change, save, openPanel: () => setPanel(true) }}>
      {children}
      {panel && <AccountPanel problem={problem} onClose={closePanel} />}
    </Context>
  );
}

export function AccountButton() {
  const { signIn, user, openPanel } = useAccount();
  if (!signIn) return null;
  return user ? (
    <button className="acc on" type="button" aria-label="Your account" onClick={openPanel}>
      {(user.name ?? user.email ?? "?")[0].toUpperCase()}
    </button>
  ) : (
    <button className="acc" type="button" onClick={openPanel}>
      Sign in
    </button>
  );
}
