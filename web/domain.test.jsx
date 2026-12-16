// @vitest-environment jsdom
import React from "react";
import { test, expect, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { match, seed, update } from "./domain.mjs";
import { Player } from "./app/Home";
let a = seed().users[0];
test("exact", () => expect(match(a, a).score).toBe(100));
test("missing", () => expect(match({}, {}).score).toBe(0));
test("adjacent", () =>
  expect(match(a, { games: { Valorant: "Silver" } }).score).toBe(45));
test("distant", () =>
  expect(match(a, { games: { Valorant: "Radiant" } }).score).toBe(30));
test("incompatible", () =>
  expect(
    match(a, {
      games: { Fortnite: "Gold" },
      region: "Asia",
      style: "Casual",
      languages: ["Spanish"],
    }).score,
  ).toBe(0));
for (let [id, error] of [
  ["1", "Already joined"],
  ["15", "Party full"],
  ["16", "Party expired"],
])
  test(error, () =>
    expect(() => update(seed(), "1", "join", { id })).toThrow(error),
  );
test("capacity minimum", () =>
  expect(() =>
    update(seed(), "0", "create", {
      ...seed().parties[0],
      capacity: 1,
      hours: 2,
    }),
  ).toThrow());
test("player opens", () => {
  let click = vi.fn();
  let view = render(<Player u={{ ...a, ...match(a, a) }} onClick={click} />);
  fireEvent.click(view.getByText("100%"));
  expect(click).toHaveBeenCalled();
});
