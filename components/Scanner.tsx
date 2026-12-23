"use client";

import { useEffect, useRef, useState } from "react";
import type { Match } from "@/lib/match";
import { NOT_CLEAR, NOT_FOUND, NOT_SURE, WENT_WRONG } from "@/lib/messages";
import { shrink } from "@/lib/shrink";
import { Capture } from "./Capture";
import { Confirm } from "./Confirm";
import { Result, type Details } from "./Result";
import { Strip } from "./Strip";

/** `name` is what was read from the photo. It is null for a typed search. */
type Scan = { name: string | null; matches: Match[]; expiry: string | null };
type Matches = { step: "confirm" } & Scan;
type View =
  | { step: "start" }
  | { step: "reading"; preview?: string }
  | { step: "loading" }
  | Matches
  | { step: "result"; match: Match; expiry: string | null; details: Details }
  | { step: "message"; text: string; back?: Matches; typeInstead?: boolean };

/** An error whose text is meant for the person using the app. */
class Shown extends Error {
  constructor(
    message: string,
    readonly typeInstead = false,
  ) {
    super(message);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const body = await response.json();
  if (!response.ok) throw new Shown(body.error ?? WENT_WRONG, response.status === 429);
  return body;
}

function toChoices(scan: Scan): View {
  return scan.matches.length
    ? { step: "confirm", ...scan }
    : { step: "message", text: NOT_FOUND };
}

export function Scanner() {
  const [view, setView] = useState<View>({ step: "start" });
  const nameRef = useRef<HTMLInputElement>(null);
  const outRef = useRef<HTMLElement>(null);
  const busy = view.step === "reading" || view.step === "loading";

  // The button just pressed often disappears, so move focus to what replaced it.
  useEffect(() => {
    if (view.step === "start") return;
    if (view.step === "message" && view.typeInstead) {
      nameRef.current!.focus();
      return;
    }
    outRef.current!.focus({ preventScroll: true });
    if (innerWidth <= 800) outRef.current!.scrollIntoView({ block: "start" });
  }, [view]);

  async function show(work: () => Promise<View>) {
    try {
      setView(await work());
    } catch (error) {
      setView(
        error instanceof Shown
          ? { step: "message", text: error.message, typeInstead: error.typeInstead }
          : { step: "message", text: WENT_WRONG },
      );
    }
  }

  function scan(photo: File) {
    setView({ step: "reading" });
    void show(async () => {
      const small = await shrink(photo).catch(() => {
        throw new Shown(NOT_CLEAR);
      });
      const preview = URL.createObjectURL(small);
      setView({ step: "reading", preview });
      try {
        const form = new FormData();
        form.set("photo", small, "strip.jpg");
        return toChoices(await request<Scan>("/api/scan", { method: "POST", body: form }));
      } finally {
        URL.revokeObjectURL(preview);
      }
    });
  }

  function search(name: string) {
    setView({ step: "loading" });
    void show(async () => {
      const { matches } = await request<{ matches: Match[] }>(
        `/api/search?q=${encodeURIComponent(name)}`,
      );
      return toChoices({ name: null, matches, expiry: null });
    });
  }

  function choose(match: Match, expiry: string | null) {
    setView({ step: "loading" });
    void show(async () => {
      const salts = new URLSearchParams(match.salts.map(({ name }) => ["salt", name]));
      const details = await request<Details>(`/api/medicine/${match.id}?${salts}`);
      return { step: "result", match, expiry, details };
    });
  }

  return (
    <div className="rig">
      <Capture busy={busy} nameRef={nameRef} onPhoto={scan} onName={search} />
      <section className="out" ref={outRef} tabIndex={-1} aria-label="Result" aria-live="polite">
        {view.step === "start" && (
          <>
            <h3>Lay the strip flat, name side up</h3>
            <Strip />
          </>
        )}
        {view.step === "reading" && (
          <>
            <h3>Reading the strip</h3>
            {view.preview && (
              <div className="scan">
                {/* A local preview, so next/image has nothing to optimise. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={view.preview} alt="Your photo" />
              </div>
            )}
          </>
        )}
        {view.step === "loading" && <h3>Looking it up</h3>}
        {view.step === "confirm" && (
          <Confirm
            name={view.name}
            matches={view.matches}
            onChoose={(match) => choose(match, view.expiry)}
            onNone={() => setView({ step: "message", text: NOT_SURE, back: view })}
          />
        )}
        {view.step === "result" && (
          <Result match={view.match} expiry={view.expiry} details={view.details} />
        )}
        {view.step === "message" && (
          <div className="in-up">
            <h3>{view.text}</h3>
            {view.back && (
              <button className="btn" type="button" onClick={() => setView(view.back!)}>
                Go back to the matches
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
