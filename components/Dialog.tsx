"use client";

import { useId, useLayoutEffect, useRef, type ReactNode } from "react";

type Props = {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  /** Stay open when the visitor taps beside it. */
  keep?: boolean;
};

export function Dialog({ title, onClose, children, className = "", keep = false }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close(); // puts focus back on the button that opened it
  }, []);
  return (
    <dialog
      className={`panel ${className}`}
      ref={ref}
      aria-labelledby={titleId}
      onClose={() => {
        // Closing it ourselves, above, also ends up here.
        if (ref.current && !ref.current.open) onClose();
      }}
      onClick={(event) => {
        // The dialog itself is only hit outside its content.
        if (!keep && event.target === event.currentTarget) onClose();
      }}
    >
      <div className="inner">
        <div className="head">
          <h2 id={titleId}>{title}</h2>
          <button className="x" type="button" onClick={onClose}>
            Close
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
