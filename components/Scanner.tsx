"use client";

import { useEffect, useRef, useState } from "react";
import type { Match } from "@/lib/match";
import { NOT_CLEAR, NOT_FOUND, NOT_SURE, WENT_WRONG } from "@/lib/messages";
import { request, Shown } from "@/lib/request";
import { shrink, TINY } from "@/lib/shrink";
import { formFor, useAccount } from "./Account";
import { Capture } from "./Capture";
import { Confirm } from "./Confirm";
import { Result, type Details } from "./Result";
import { Strip } from "./Strip";

/** `name` is what was read from the photo. It is null for a typed search. */
type Scan = { name: string | null; matches: Match[]; expiry: string | null };
/** `photo` is the tiny copy for the box and past scans. It is null for a typed search. */
type Matches = { step: "confirm"; photo: Blob | null } & Scan;
type Start = { step: "start" };
type View =
  | Start
  | { step: "reading"; preview?: string }
  | { step: "loading" }
  | Matches
  | { step: "result"; match: Match; details: Details; back: Matches }
  | { step: "message"; text: string; back?: Matches; typeInstead?: boolean };

/** What the pop-up opens with. Coming back to the start makes a new one, so that focus moves. */
const OPENING: Start = { step: "start" };

function toChoices(scan: Scan, photo: Blob | null): View {
  return scan.matches.length
    ? { step: "confirm", photo, ...scan }
    : { step: "message", text: NOT_FOUND };
}

export function Scanner() {
  const { user, change } = useAccount();
  const [view, setView] = useState<View>(OPENING);
  const nameRef = useRef<HTMLInputElement>(null);
  const outRef = useRef<HTMLElement>(null);
  const busy = view.step === "reading" || view.step === "loading";
  const back = "back" in view ? view.back : undefined;
  // One thing at a time. After a failed try, the ways to try again belong beside the message.
  const taking = view.step === "start" || (view.step === "message" && !back);

  // The button just pressed often disappears, so move focus to what replaced it.
  useEffect(() => {
    if (view === OPENING) return;
    if (view.step === "message" && view.typeInstead) {
      nameRef.current!.focus();
      return;
    }
    outRef.current!.focus({ preventScroll: true });
    outRef.current!.closest("dialog")!.scrollTop = 0;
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
      const [small, tiny] = await Promise.all([shrink(photo), shrink(photo, TINY)]).catch(() => {
        throw new Shown(NOT_CLEAR);
      });
      const preview = URL.createObjectURL(small);
      setView({ step: "reading", preview });
      try {
        const form = new FormData();
        form.set("photo", small, "strip.jpg");
        return toChoices(await request<Scan>("/api/scan", { method: "POST", body: form }), tiny);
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
      return toChoices({ name: null, matches, expiry: null }, null);
    });
  }

  function choose(match: Match, back: Matches) {
    const { expiry, photo } = back;
    setView({ step: "loading" });
    void show(async () => {
      const salts = new URLSearchParams(match.salts.map(({ name }) => ["salt", name]));
      const details = await request<Details>(`/api/medicine/${match.id}?${salts}`);
      if (user && photo) {
        // A past scan that fails to save must not get in the way of the result.
        const body = formFor({ medicineId: match.id, expiry, photo });
        void change(() => request("/api/scans", { method: "POST", body }));
      }
      return { step: "result", match, details, back };
    });
  }

  return (
    <div className={`rig ${taking ? "" : "one"} ${view.step === "message" ? "told" : ""}`}>
      {!taking && !busy && (
        <button className="back" type="button" onClick={() => setView(back ?? { step: "start" })}>
          Back
        </button>
      )}
      <Capture hidden={!taking} busy={busy} nameRef={nameRef} onPhoto={scan} onName={search} />
      <section className="out" ref={outRef} tabIndex={-1} aria-label="Result" aria-live="polite">
        {view.step === "start" && (
          <>
            <h3>Lay it flat, name side up</h3>
            <Strip />
          </>
        )}
        {view.step === "reading" && (
          <>
            <h3>Reading the name</h3>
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
            onChoose={(match) => choose(match, view)}
            onNone={() => setView({ step: "message", text: NOT_SURE, back: view })}
          />
        )}
        {view.step === "result" && (
          <Result match={view.match} expiry={view.back.expiry} details={view.details} save={{ photo: view.back.photo }} />
        )}
        {view.step === "message" && (
          <div className="in-up">
            <h3>{view.text}</h3>
            {view.back && (
              <button className="btn" type="button" onClick={() => setView({ step: "start" })}>
                Try another name or photo
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
