"use client";

import Link from "next/link";
import { useState } from "react";
import { request } from "@/lib/request";
import { useAccount } from "./Account";
import { Avatar } from "./Avatar";
import { ConfirmButton } from "./ConfirmButton";
import { Dialog } from "./Dialog";
import { StripPhoto } from "./StripPhoto";

const when = (at: string) =>
  new Date(at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

export function AccountPanel({ problem, onClose }: { problem: string | null; onClose: () => void }) {
  const { user, scans, change } = useAccount();
  const [error, setError] = useState(problem);
  const run = async (url: string, method: string, thenClose = false) => {
    const failed = await change(() => request(url, { method }));
    if (failed || !thenClose) setError(failed);
    else onClose();
  };

  if (!user) {
    return (
      <Dialog title="Sign in to keep your box" onClose={onClose}>
        {error && (
          <p className="note alert" role="alert">
            {error}
          </p>
        )}
        <p>
          You can scan without an account. Sign in to save medicines and see your past scans.
        </p>
        {/* Not a Link: this leaves the site for Google. */}
        <a className="btn" href="/auth/sign-in">
          Continue with Google
        </a>
        <p className="small">
          Google handles the sign-in, and we never see your password. We keep your email address,
          your box, your past scans and a tiny photo of each medicine. You can delete it all at any
          time. <a href="/privacy">Read what we keep</a>
        </p>
      </Dialog>
    );
  }
  return (
    <Dialog title="Your account" onClose={onClose}>
      {error && (
        <p className="note alert" role="alert">
          {error}
        </p>
      )}
      <p className="who">
        <Avatar n={user.avatar} />
        <span>Signed in as {user.email ?? user.name}</span>
      </p>
      <h3>Past scans</h3>
      <ul className="hist">
        {scans.map((scan) => (
          <li key={scan.id}>
            <StripPhoto src={scan.hasPhoto ? `/api/scans/${scan.id}/photo` : null} brand={scan.brand} />
            <div>
              <b>{scan.brand}</b>
              <span className="small">{when(scan.at)}</span>
            </div>
            <ConfirmButton
              label="Delete"
              name={`Delete the ${scan.brand} scan`}
              sure="Sure?"
              onConfirm={() => run(`/api/scans/${scan.id}`, "DELETE")}
            />
          </li>
        ))}
        {!scans.length && <li className="none">No scans yet. Your next scan will show here.</li>}
      </ul>
      <Link className="btn" href="/box" onClick={onClose}>
        Open my box
      </Link>
      <button className="btn line" type="button" onClick={() => run("/api/account/sign-out", "POST", true)}>
        Sign out
      </button>
      <ConfirmButton
        className="wipe"
        label="Delete all my data"
        sure="Delete everything? Press again"
        onConfirm={() => run("/api/account", "DELETE", true)}
      />
    </Dialog>
  );
}
