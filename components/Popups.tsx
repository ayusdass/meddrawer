"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { Dialog } from "./Dialog";
import { HowItWorks } from "./HowItWorks";
import { Scanner } from "./Scanner";

type Name = "scan" | "how";
const Context = createContext<(name: Name | null) => void>(() => {});
/** Opens a pop-up by name. Null closes it. */
export const usePopup = () => useContext(Context);

export function Popups({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<Name | null>(null);
  const close = () => setOpen(null);
  return (
    <Context value={setOpen}>
      {children}
      {open === "scan" && (
        <Dialog key="scan" title="Scan your strip" className="sheet" keep onClose={close}>
          <Scanner />
        </Dialog>
      )}
      {open === "how" && (
        <Dialog key="how" title="Three steps, and you check the middle one" className="tour" onClose={close}>
          <HowItWorks onScan={() => setOpen("scan")} />
        </Dialog>
      )}
    </Context>
  );
}

export function PopupButton({ opens, className, children }: { opens: Name; className: string; children: ReactNode }) {
  const open = usePopup();
  return (
    <button className={className} type="button" aria-haspopup="dialog" onClick={() => open(opens)}>
      {children}
    </button>
  );
}
