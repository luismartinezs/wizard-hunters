import type { DamageType } from "../types";

type DamageTypeDef = {
  id: DamageType;
  name: string;
  color: string;
  hue: number;
  onHitBlurb: string;
};

export const DAMAGE_DEFS: Record<DamageType, DamageTypeDef> = {
  physical: {
    id: "physical",
    name: "Physical",
    color: "#ddd",
    hue: 0,
    onHitBlurb: "Raw impact.",
  },
  fire: {
    id: "fire",
    name: "Fire",
    color: "#ff7a2e",
    hue: 20,
    onHitBlurb: "Burns enemy for DoT.",
  },
  lightning: {
    id: "lightning",
    name: "Lightning",
    color: "#6ad0ff",
    hue: 200,
    onHitBlurb: "Chains to a nearby enemy.",
  },
  ice: {
    id: "ice",
    name: "Ice",
    color: "#aaf3ff",
    hue: 180,
    onHitBlurb: "Slows the target.",
  },
  magic: {
    id: "magic",
    name: "Arcane",
    color: "#b07cff",
    hue: 270,
    onHitBlurb: "Ignores armor entirely.",
  },
  poison: {
    id: "poison",
    name: "Poison",
    color: "#8cff6b",
    hue: 110,
    onHitBlurb: "Stacks poison DoT.",
  },
  bleed: {
    id: "bleed",
    name: "Bleed",
    color: "#ff5566",
    hue: 0,
    onHitBlurb: "DoT that scales with enemy HP.",
  },
  holy: {
    id: "holy",
    name: "Holy",
    color: "#fff1a8",
    hue: 50,
    onHitBlurb: "Extra dmg vs marked targets.",
  },
  dark: {
    id: "dark",
    name: "Umbral",
    color: "#c56bff",
    hue: 290,
    onHitBlurb: "Heals you for 10% damage.",
  },
};
