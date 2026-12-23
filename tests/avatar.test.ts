import { randomUUID } from "node:crypto";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Avatar } from "../components/Avatar";
import { avatarFor, AVATARS } from "../lib/avatar";

it("gives each person one of 12 pictures, and always the same one", () => {
  const id = randomUUID();
  expect(avatarFor(id)).toBe(avatarFor(id));
  const seen = new Set(Array.from({ length: 2000 }, () => avatarFor(randomUUID())));
  expect([...seen].sort((a, b) => a - b)).toEqual(Array.from({ length: 12 }, (_, i) => i));
  expect(AVATARS).toBe(12);
});

it("has a different drawing for each", () => {
  const drawings = Array.from({ length: AVATARS }, (_, n) => renderToStaticMarkup(createElement(Avatar, { n })));
  expect(new Set(drawings).size).toBe(AVATARS);
});
