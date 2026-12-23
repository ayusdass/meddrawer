import type { RefObject } from "react";

type Props = {
  /** Hidden rather than removed, so that a typed name is still there on the way back. */
  hidden: boolean;
  busy: boolean;
  nameRef: RefObject<HTMLInputElement | null>;
  onPhoto: (photo: File) => void;
  onName: (name: string) => void;
};

type PickProps = { className: string; label: string; camera?: boolean; busy: boolean; onPhoto: (photo: File) => void };

function Pick({ className, label, camera, busy, onPhoto }: PickProps) {
  return (
    <label className={`btn shoot ${className}`}>
      <input
        className="sr"
        type="file"
        accept="image/*"
        capture={camera ? "environment" : undefined} // the back camera
        disabled={busy}
        onChange={(event) => {
          const photo = event.target.files?.[0];
          event.target.value = ""; // so the same photo can be chosen again
          if (photo) onPhoto(photo);
        }}
      />
      {label}
    </label>
  );
}

export function Capture({ hidden, busy, nameRef, onPhoto, onName }: Props) {
  return (
    <div className="take" hidden={hidden}>
      <div className="picks">
        {/* Some phones offer only the gallery unless asked for the camera. */}
        <Pick className="snap" label="Take a photo" camera busy={busy} onPhoto={onPhoto} />
        <Pick className="pick" label="Choose a photo" busy={busy} onPhoto={onPhoto} />
      </div>
      <p data-testid="photo-notice">
        Google&apos;s Gemini reads the photo, and Google may use it to improve its products.
        Photograph only the medicine, not a prescription or a label with a name on it.
      </p>
      <form
        className="find"
        role="search"
        aria-label="All medicines"
        onSubmit={(event) => {
          event.preventDefault();
          const name = nameRef.current!.value.trim();
          if (name) onName(name);
        }}
      >
        <label htmlFor="medicine-name">Medicine name</label>
        <input
          id="medicine-name"
          ref={nameRef}
          type="search"
          placeholder="Or type it, such as Dolo"
          maxLength={80}
          autoComplete="off"
        />
        <button className="btn" type="submit" disabled={busy}>
          Search
        </button>
      </form>
    </div>
  );
}
