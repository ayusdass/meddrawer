"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { Dialog } from "./Dialog";
import { Scanner } from "./Scanner";

const Context = createContext<(open: boolean) => void>(() => {});
/** Opens or closes the scan pop-up. */
export const useScanPopup = () => useContext(Context);

export function ScanPopup({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Context value={setOpen}>
      {children}
      {open && (
        <Dialog title="Scan your medicine" className="sheet" keep onClose={() => setOpen(false)}>
          <Scanner />
        </Dialog>
      )}
    </Context>
  );
}

export function ScanButton({ className = "btn", children = "Try a scan" }: { className?: string; children?: ReactNode }) {
  const open = useScanPopup();
  return (
    <button className={className} type="button" aria-haspopup="dialog" onClick={() => open(true)}>
      {children}
    </button>
  );
}
