"use client";

import { useState, type ReactNode } from "react";
import { expiryState, listedFor, sharedSalts, type BoxEntry } from "@/lib/box";
import { messageOf, request, Shown } from "@/lib/request";
import { NOT_CLEAR } from "@/lib/messages";
import { shrink, TINY } from "@/lib/shrink";
import { useAccount } from "./Account";
import { ConfirmButton } from "./ConfirmButton";
import { Dialog } from "./Dialog";
import { KindIcon } from "./KindIcon";
import { Result, type Details } from "./Result";
import { ScanButton } from "./ScanPopup";
import { StripPhoto } from "./StripPhoto";

const names = new Intl.ListFormat("en-GB", { type: "conjunction" });
const monthYear = (expiry: string) => expiry.split("-").reverse().join("/");

function When({ expiry }: { expiry: string | null }) {
  const state = expiryState(expiry);
  if (!expiry) return <p className="when-ex">No expiry date saved. Check the pack</p>;
  if (state === "expired") {
    return (
      <p className="when-ex">
        <strong className="expired">Expired</strong> {monthYear(expiry)}
      </p>
    );
  }
  return (
    <p className="when-ex">
      {state === "soon" && <strong className="soon">Expires soon</strong>} Expires {monthYear(expiry)}
    </p>
  );
}

type ItemProps = {
  item: BoxEntry;
  version: number;
  onError: (message: string) => void;
  onPhoto: (photo: File) => void;
  onRemove: () => void;
};

function Item({ item, version, onError, onPhoto, onRemove }: ItemProps) {
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState<Details | "loading" | null>(null);
  const { brand, salts } = item.medicine;
  const src = item.hasPhoto ? `/api/box/${item.id}/photo?v=${version}` : null;
  const change = src ? "Change photo" : "Add a photo";
  async function read() {
    setDetails("loading");
    try {
      const found = await request<Details>(`/api/medicine/${item.medicine.id}`);
      setDetails((now) => now && found); // null when it was closed while loading
    } catch (problem) {
      setDetails(null);
      onError(messageOf(problem));
    }
  }
  return (
    <li className="card">
      {src ? (
        <button className="look" type="button" aria-label={`Enlarge your photo of ${brand}`} onClick={() => setOpen(true)}>
          <StripPhoto src={src} brand={brand} />
        </button>
      ) : (
        <StripPhoto src={null} brand={brand} />
      )}
      <div>
        <h3>
          <KindIcon brand={brand} />
          {brand}
        </h3>
        <p className="small">
          {salts.map(({ name, strength }) => [name, strength].filter(Boolean).join(" ")).join(" + ")}
        </p>
        <p className="use">{item.uses[0] ?? "Ask your pharmacist what this is for"}</p>
        <When expiry={item.expiry} />
        <button className="btn read" type="button" aria-label={`Read about it: ${brand}`} onClick={read}>
          Read about it
        </button>
        <div className="do">
          <label className="change">
            <input
              className="sr"
              type="file"
              accept="image/*"
              aria-label={`${change} of ${brand}`}
              onChange={(event) => {
                const photo = event.target.files?.[0];
                event.target.value = "";
                if (photo) onPhoto(photo);
              }}
            />
            {change}
          </label>
          <ConfirmButton label="Remove" name={`Remove ${brand}`} sure="Remove it? Press again" onConfirm={onRemove} />
        </div>
      </div>
      {details && (
        <Dialog title={brand} className="about" onClose={() => setDetails(null)}>
          {details === "loading" ? (
            <p role="status">Looking it up</p>
          ) : (
            <Result match={item.medicine} expiry={item.expiry} details={details} />
          )}
        </Dialog>
      )}
      {open && (
        <Dialog title={brand} onClose={() => setOpen(false)}>
          <StripPhoto src={src} brand={brand} />
        </Dialog>
      )}
    </li>
  );
}

type DrawerProps = { className?: string; opens?: boolean; children: ReactNode };

/** The drawer from the logo, pulled open. Capsules peek out from behind it. */
function Drawer({ className = "", opens = false, children }: DrawerProps) {
  // Only as it first appears. It must not open again while someone types a search.
  const [slides] = useState(opens);
  return (
    <div className={`cabinet ${className} ${slides ? "slides" : ""}`}>
      <div className="peek" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div className="drawer">{children}</div>
    </div>
  );
}

function Tally({ box }: { box: BoxEntry[] }) {
  const count = (wanted: string) => box.filter((item) => expiryState(item.expiry) === wanted).length;
  const [soon, expired] = [count("soon"), count("expired")];
  return (
    <ul className="tally" aria-label="At a glance">
      <li>
        <b>{box.length}</b> {box.length === 1 ? "medicine" : "medicines"}
      </li>
      {soon > 0 && (
        <li className="near">
          <b>{soon}</b> near expiry
        </li>
      )}
      {expired > 0 && (
        <li className="over">
          <b>{expired}</b> expired
        </li>
      )}
    </ul>
  );
}

export function Box() {
  const { signIn, ready, user, box, change, openPanel } = useAccount();
  const [text, setText] = useState("");
  const [version, setVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);
  if (!signIn || !user) {
    return (
      <section className="box" id="box">
        <div className="wrap">
          <h1>My medicine box</h1>
          <Drawer key={String(ready)} opens={ready}>
            <div className="empty">
              {signIn ? (
                <>
                  <h2>Know what you have at home</h2>
                  <p>Sign in to keep a list of your medicines, with a photo to help you find each one.</p>
                  <button className="btn" type="button" disabled={!ready} onClick={openPanel}>
                    Sign in to start your box
                  </button>
                </>
              ) : (
                <p role="status">{ready ? "The medicine box is not open yet." : "Opening your box"}</p>
              )}
            </div>
          </Drawer>
        </div>
      </section>
    );
  }

  const wanted = text.trim();
  const found = box.filter((item) => listedFor(item, text));
  const isExpired = (item: BoxEntry) => expiryState(item.expiry) === "expired";
  const usable = found.filter((item) => !isExpired(item));
  const expired = found.filter(isExpired);

  const count = !wanted
    ? ""
    : usable.length
      ? `${usable.length} in your box listed for "${wanted}"`
      : `Nothing usable in your box is listed for "${wanted}"`;

  const row = (item: BoxEntry) => (
    <Item
      key={item.id}
      item={item}
      version={version}
      onError={setError}
      onRemove={async () =>
        setError(await change(() => request(`/api/box/${item.id}`, { method: "DELETE" })))
      }
      onPhoto={async (photo) => {
        try {
          const small = await shrink(photo, TINY).catch(() => {
            throw new Shown(NOT_CLEAR);
          });
          const form = new FormData();
          form.set("photo", small, "strip.jpg");
          setError(await change(() => request(`/api/box/${item.id}/photo`, { method: "PUT", body: form })));
          setVersion((now) => now + 1); // the address is the same, so ask for the new picture
        } catch (problem) {
          setError(messageOf(problem));
        }
      }}
    />
  );

  return (
    <section className="box" id="box">
      <div className="wrap">
        <div className="top">
          <h1>My medicine box</h1>
          {box.length > 0 && <Tally box={box} />}
        </div>
        {box.length > 0 && (
          <form className="find" role="search" aria-label="Your box" onSubmit={(event) => event.preventDefault()}>
            <input
              type="search"
              aria-label="Search your box"
              placeholder="Search fever, acidity, allergy"
              autoComplete="off"
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
            {["Fever", "Allergy"].map((word) => (
              <button className="chip" type="button" key={word} onClick={() => setText(word.toLowerCase())}>
                {word}
              </button>
            ))}
            <button className="chip" type="button" onClick={() => setText("")}>
              Show all
            </button>
          </form>
        )}
        {error && (
          <p className="note alert" role="alert">
            {error}
          </p>
        )}
        <p className="count" aria-live="polite">
          {count}
        </p>
        {sharedSalts(box).map(({ salt, brands }) => (
          <p className="note alert" key={salt}>
            {names.format(brands)} contain {salt}. Using them together could be too much. Ask a
            pharmacist first.
          </p>
        ))}

        {!box.length ? (
          <Drawer opens>
            <div className="empty">
              <h2>Your drawer is empty</h2>
              <p>Scan a strip, tube or bottle, then save it here.</p>
              <ScanButton>Add a medicine</ScanButton>
            </div>
          </Drawer>
        ) : (
          (usable.length > 0 || !wanted) && (
            <Drawer opens={!wanted}>
              <h2 className="sr">Medicines</h2>
              <ul className="shelf">
                {usable.map(row)}
                {!wanted && (
                  <li className="add">
                    <ScanButton className="slot">Add a medicine</ScanButton>
                  </li>
                )}
              </ul>
            </Drawer>
          )
        )}
        {expired.length > 0 && (
          <section className="dead" aria-label="Expired. Do not use">
            <Drawer className="old">
              <h2>Expired. Do not use</h2>
              <ul className="shelf">{expired.map(row)}</ul>
            </Drawer>
          </section>
        )}
        {box.length > 0 && (
          <p className="small">
            The box shows what each medicine is listed for. It does not choose one for you, and no
            pharmacist has checked it. Ask a doctor or pharmacist first for a child, in pregnancy, or
            if you take other medicines.
          </p>
        )}
      </div>
    </section>
  );
}
