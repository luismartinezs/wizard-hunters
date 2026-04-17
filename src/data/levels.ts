import type { LevelDef } from "../types";

export const LEVELS: LevelDef[] = [
  {
    id: "greenwood",
    name: "Greenwood Fields",
    tagline: "Open meadow. Ideal for first lessons.",
    waves: 10,
    difficultyMult: 1,
    bgHue: 130,
  },
  {
    id: "ashen",
    name: "Ashen Expanse",
    tagline: "Burnt ground, emboldened foes.",
    waves: 15,
    difficultyMult: 1.35,
    bgHue: 20,
    unlock: {
      text: "Reach wave 8 in Greenwood Fields.",
      test: (m) => m.tracking.highestWave >= 8,
    },
  },
  {
    id: "frostpeak",
    name: "Frostpeak",
    tagline: "Hostile cold, hostile armor.",
    waves: 20,
    difficultyMult: 1.7,
    bgHue: 200,
    unlock: {
      text: "Reach wave 12.",
      test: (m) => m.tracking.highestWave >= 12,
    },
  },
  {
    id: "voidspire",
    name: "Voidspire",
    tagline: "Final ascent. No quarter.",
    waves: 25,
    difficultyMult: 2.1,
    bgHue: 270,
    unlock: {
      text: "Reach wave 18.",
      test: (m) => m.tracking.highestWave >= 18,
    },
  },
];

export const LEVEL_BY_ID: Record<string, LevelDef> = LEVELS.reduce(
  (acc, l) => {
    acc[l.id] = l;
    return acc;
  },
  {} as Record<string, LevelDef>,
);
