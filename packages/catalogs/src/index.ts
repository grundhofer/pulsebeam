// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

// The question catalogues (PLAN.md 2.5): a card has a title and two poles, „gut sieht so aus“ and „schlecht sieht so
// aus“, in German and English. The words are PulseBeam's own. The topics resemble known models of team health checks
// and developer experience; their wording and names are not taken over (PLAN.md 8). The pulse asks five cards of a
// catalogue (`pulse`). Plain data: nothing here does anything when it is imported.

import type { CatalogueId } from "@pulsebeam/shared";

export type Language = "de" | "en";

export type CardText = {
  title: string;
  /** what it looks like when this is good */
  good: string;
  /** what it looks like when this is bad */
  bad: string;
};

export type Card = {
  /** stable: results of later stages are stored under it */
  id: string;
  /** one of the five cards the pulse asks */
  pulse: boolean;
  text: Record<Language, CardText>;
};

export type Catalogue = {
  id: CatalogueId;
  name: Record<Language, string>;
  /** one sentence: for whom the catalogue is */
  summary: Record<Language, string>;
  cards: Card[];
};

const team: Catalogue = {
  id: "team",
  name: { de: "Team-Check", en: "Team check" },
  summary: {
    de: "Für jedes Team: Ziel, Tempo, Zusammenarbeit, Belastung.",
    en: "For any team: purpose, pace, collaboration, workload.",
  },
  cards: [
    {
      id: "purpose",
      pulse: true,
      text: {
        de: {
          title: "Ziel",
          good: "Wir wissen, wofür wir arbeiten, und finden es sinnvoll.",
          bad: "Wir arbeiten ab, ohne zu wissen wozu.",
        },
        en: {
          title: "Purpose",
          good: "We know what we work for, and it makes sense to us.",
          bad: "We work through tasks without knowing why.",
        },
      },
    },
    {
      id: "pace",
      pulse: true,
      text: {
        de: {
          title: "Tempo",
          good: "Wir liefern regelmäßig, ohne zu hetzen.",
          bad: "Wir kommen kaum voran oder rennen dauernd.",
        },
        en: {
          title: "Pace",
          good: "We deliver regularly without rushing.",
          bad: "We barely move forward, or we are always running.",
        },
      },
    },
    {
      id: "quality",
      pulse: false,
      text: {
        de: {
          title: "Qualität",
          good: "Wir sind stolz auf das, was wir abgeben.",
          bad: "Wir schieben Mängel vor uns her.",
        },
        en: {
          title: "Quality",
          good: "We are proud of what we hand over.",
          bad: "We keep pushing known flaws ahead of us.",
        },
      },
    },
    {
      id: "speak-up",
      pulse: true,
      text: {
        de: {
          title: "Offen reden",
          good: "Ich kann Fehler und Bedenken ansprechen, ohne Folgen zu fürchten.",
          bad: "Manches sagt man hier besser nicht.",
        },
        en: {
          title: "Speaking up",
          good: "I can raise mistakes and concerns without fearing the consequences.",
          bad: "Some things are better left unsaid here.",
        },
      },
    },
    {
      id: "support",
      pulse: true,
      text: {
        de: {
          title: "Unterstützung",
          good: "Wenn ich feststecke, hilft mir jemand.",
          bad: "Mit Problemen bin ich allein.",
        },
        en: {
          title: "Support",
          good: "When I am stuck, someone helps me.",
          bad: "I am on my own with problems.",
        },
      },
    },
    {
      id: "collaboration",
      pulse: false,
      text: {
        de: {
          title: "Zusammenarbeit",
          good: "Wir arbeiten miteinander, nicht nebeneinander.",
          bad: "Jeder kämpft für sich.",
        },
        en: {
          title: "Collaboration",
          good: "We work together, not side by side.",
          bad: "Everyone fights their own battle.",
        },
      },
    },
    {
      id: "say",
      pulse: false,
      text: {
        de: {
          title: "Mitsprache",
          good: "Wir entscheiden mit, wie wir arbeiten.",
          bad: "Andere entscheiden über unseren Kopf hinweg.",
        },
        en: {
          title: "Having a say",
          good: "We help decide how we work.",
          bad: "Others decide over our heads.",
        },
      },
    },
    {
      id: "learning",
      pulse: false,
      text: {
        de: {
          title: "Lernen",
          good: "Ich lerne hier ständig dazu.",
          bad: "Ich trete auf der Stelle.",
        },
        en: {
          title: "Learning",
          good: "I keep learning here.",
          bad: "I am standing still.",
        },
      },
    },
    {
      id: "workload",
      pulse: true,
      text: {
        de: {
          title: "Belastung",
          good: "Das Pensum ist auf Dauer gut zu schaffen.",
          bad: "Ich bin dauerhaft am Limit.",
        },
        en: {
          title: "Workload",
          good: "The workload is sustainable in the long run.",
          bad: "I am constantly at my limit.",
        },
      },
    },
    {
      id: "fun",
      pulse: false,
      text: {
        de: {
          title: "Spaß",
          good: "Ich arbeite gern in diesem Team.",
          bad: "Ich zähle die Stunden.",
        },
        en: {
          title: "Fun",
          good: "I enjoy working in this team.",
          bad: "I count the hours.",
        },
      },
    },
  ],
};

const devex: Catalogue = {
  id: "devex",
  name: { de: "DevEx-Check", en: "DevEx check" },
  summary: {
    de: "Für Entwicklerteams: Fokus, Rückmeldung, Code, Ausliefern.",
    en: "For developer teams: focus, feedback, code, shipping.",
  },
  cards: [
    {
      id: "focus",
      pulse: true,
      text: {
        de: {
          title: "Fokus",
          good: "Ich habe lange Strecken ohne Unterbrechung.",
          bad: "Mein Tag zerfällt in Schnipsel.",
        },
        en: {
          title: "Focus",
          good: "I get long stretches without interruption.",
          bad: "My day falls apart into fragments.",
        },
      },
    },
    {
      id: "feedback",
      pulse: true,
      text: {
        de: {
          title: "Rückmeldung",
          good: "Build, Tests und Review antworten schnell.",
          bad: "Ich warte ständig auf Maschinen oder Menschen.",
        },
        en: {
          title: "Feedback",
          good: "Builds, tests and reviews answer quickly.",
          bad: "I keep waiting for machines or people.",
        },
      },
    },
    {
      id: "clarity",
      pulse: true,
      text: {
        de: {
          title: "Verständlichkeit",
          good: "Ich verstehe den Code, an dem ich arbeite.",
          bad: "Jede Änderung ist eine Expedition.",
        },
        en: {
          title: "Clarity",
          good: "I understand the code I work on.",
          bad: "Every change is an expedition.",
        },
      },
    },
    {
      id: "tools",
      pulse: false,
      text: {
        de: {
          title: "Werkzeuge",
          good: "Meine Umgebung läuft und hilft mir.",
          bad: "Ich kämpfe mit Setup und Werkzeugen.",
        },
        en: {
          title: "Tools",
          good: "My environment works and helps me.",
          bad: "I fight with setup and tools.",
        },
      },
    },
    {
      id: "shipping",
      pulse: true,
      text: {
        de: {
          title: "Ausliefern",
          good: "Ein Release ist Routine.",
          bad: "Ein Release ist ein Risiko mit Herzklopfen.",
        },
        en: {
          title: "Shipping",
          good: "A release is routine.",
          bad: "A release is a nerve-racking risk.",
        },
      },
    },
    {
      id: "test-trust",
      pulse: false,
      text: {
        de: {
          title: "Testvertrauen",
          good: "Wenn die Tests grün sind, glaube ich ihnen.",
          bad: "Grün heißt hier wenig.",
        },
        en: {
          title: "Trust in tests",
          good: "When the tests are green, I believe them.",
          bad: "Green means little here.",
        },
      },
    },
    {
      id: "knowledge",
      pulse: false,
      text: {
        de: {
          title: "Wissen finden",
          good: "Was ich wissen muss, finde ich schnell.",
          bad: "Wissen steckt in Köpfen.",
        },
        en: {
          title: "Finding knowledge",
          good: "I quickly find what I need to know.",
          bad: "Knowledge lives in people's heads.",
        },
      },
    },
    {
      id: "on-call",
      pulse: true,
      text: {
        de: {
          title: "Bereitschaft",
          good: "Störungen und Bereitschaft sind fair verteilt und selten.",
          bad: "Störungen fressen meine Woche.",
        },
        en: {
          title: "On call",
          good: "Incidents and on-call duty are rare and shared fairly.",
          bad: "Incidents eat up my week.",
        },
      },
    },
  ],
};

/** Every catalogue, by its id. */
export const CATALOGUES: Record<CatalogueId, Catalogue> = { team, devex };

/** How many cards the pulse asks. */
export const PULSE_CARDS = 5;

/** The cards the pulse asks of a catalogue, in the catalogue's order. */
export function pulseCards(catalogue: Catalogue): Card[] {
  return catalogue.cards.filter((card) => card.pulse);
}
