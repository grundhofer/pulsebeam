// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from "vitest";
import { catalogueIdSchema } from "@pulsebeam/shared";
import { CATALOGUES, PULSE_CARDS, pulseCards, type Language } from "../src/index.js";

const LANGUAGES: Language[] = ["de", "en"];

describe("the catalogues", () => {
  it("are exactly the ones a team can choose", () => {
    expect(Object.keys(CATALOGUES).sort()).toEqual([...catalogueIdSchema.options].sort());
    for (const [id, catalogue] of Object.entries(CATALOGUES)) expect(catalogue.id).toBe(id);
  });

  it("the Team-Check has ten cards, the DevEx-Check eight (PLAN.md 2.5)", () => {
    expect(CATALOGUES.team.cards).toHaveLength(10);
    expect(CATALOGUES.devex.cards).toHaveLength(8);
  });

  for (const catalogue of Object.values(CATALOGUES)) {
    describe(catalogue.id, () => {
      it("has a name and a summary in both languages", () => {
        for (const lang of LANGUAGES) {
          expect(catalogue.name[lang].trim(), lang).not.toBe("");
          expect(catalogue.summary[lang].trim(), lang).not.toBe("");
        }
      });

      it("every card has a title and both poles in both languages", () => {
        for (const card of catalogue.cards) {
          for (const lang of LANGUAGES) {
            const text = card.text[lang];
            expect(text, `${card.id} ${lang}`).toBeDefined();
            for (const part of ["title", "good", "bad"] as const) {
              expect(text[part].trim(), `${card.id} ${lang} ${part}`).not.toBe("");
            }
            expect(text.good, `${card.id} ${lang}`).not.toBe(text.bad);
          }
        }
      });

      it("card ids are unique and stable in shape", () => {
        const ids = catalogue.cards.map((card) => card.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const id of ids) expect(id).toMatch(/^[a-z][a-z-]*$/);
      });

      it(`the pulse asks ${PULSE_CARDS} cards`, () => {
        expect(pulseCards(catalogue)).toHaveLength(PULSE_CARDS);
      });
    });
  }

  it("no catalogue names the model it resembles", () => {
    const all = JSON.stringify(CATALOGUES).toLowerCase();
    expect(all).not.toContain("spotify");
    expect(all).not.toContain("squad");
  });
});
