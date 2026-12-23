import type { RefObject } from "react";

type Props = {
  busy: boolean;
  nameRef: RefObject<HTMLInputElement | null>;
  onPhoto: (photo: File) => void;
  onName: (name: string) => void;
};

export function Capture({ busy, nameRef, onPhoto, onName }: Props) {
  return (
    <div className="take">
      <label className="btn shoot">
        <input
          className="sr"
          type="file"
          accept="image/*"
          disabled={busy}
          onChange={(event) => {
            const photo = event.target.files?.[0];
            event.target.value = ""; // so the same photo can be chosen again
            if (photo) onPhoto(photo);
          }}
        />
        Photograph the strip
      </label>
      <p data-testid="photo-notice">
        Google&apos;s Gemini reads the photo, and Google may use it to improve its products.
        Photograph only the strip, not a prescription or a label with a name on it.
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
