import { WEEKS } from "../../weeks.ts";
import type { StyleWords } from "../../words.ts";

const en: StyleWords = {
  title: "My life is burning",
  intro: "One sheet of paper, ninety years. It has been burning since you were born.",
  build: "See what is left",
  thisWeek: "Back to the fire",
  admire: "See the whole sheet",
  back: "Come closer",
  all: "All my marks",
  imported: "The life in this file now burns here.",
  noScene: "This browser cannot draw the fire (WebGL 2 is missing). Everything else works, in words.",
  past: "What still glows from those days…",
  present: "This week, while it burns…",
  future: "Before the fire, I would like…",
  mine: "See my own life",
  offPlate: (birth) => `This date is not on your sheet: it holds 90 years from ${birth}.`,
  birthTooOld: "The sheet holds 90 years, and this date is further back.",
  birthMoments: "Some of your moments would fall off the sheet with this date.",
  lived: (n) => {
    const left = WEEKS - n - 1;
    if (left < 0) return "Ninety years, all in ashes.";
    return `${n.toLocaleString("en")} ${n === 1 ? "week" : "weeks"} in ashes.\n${left === 0 ? "The last one is burning." : `${left.toLocaleString("en")} still white.`}`;
  },
  plate: (lived, moments) => `The sheet. ${en.lived(lived)} ${moments.toLocaleString("en")} ${moments === 1 ? "moment" : "moments"}.`,
  hint: "Touch the sheet to change week. Write if you like, then touch a word: Enter takes the one with an ember.",
  placed: (name, wait) => (wait > 0 ? `${name}: written. The fire gets there in ${wait.toLocaleString("en")} ${wait === 1 ? "week" : "weeks"}.` : `${name}: the ember has caught.`),
  removed: (name, wait) => (wait > 0 ? `${name}: erased.` : `${name}: put out. The ash stays.`),
  remove: (name, wait) => (wait > 0 ? `Erase ${name}` : `Put out the ember: ${name}`),
};

const fr: StyleWords = {
  title: "Ma vie brûle",
  intro: "Une feuille de papier, quatre-vingt-dix ans. Elle brûle depuis ta naissance.",
  build: "Voir ce qui reste",
  thisWeek: "Revenir au feu",
  admire: "Voir la feuille entière",
  back: "S’approcher",
  all: "Toutes mes traces",
  imported: "La vie de ce fichier brûle ici, maintenant.",
  noScene: "Ce navigateur ne sait pas dessiner le feu (il lui manque WebGL 2). Tout le reste fonctionne, en mots.",
  past: "Ce qui couve de ces jours-là…",
  present: "Cette semaine qui brûle…",
  future: "Avant le feu, j’aimerais…",
  mine: "Voir ma propre vie",
  offPlate: (birth) => `Cette date n’est pas sur ta feuille, qui tient 90 ans à partir du ${birth}.`,
  birthTooOld: "La feuille tient 90 ans, et cette date est plus ancienne.",
  birthMoments: "Avec cette date, certains de tes moments sortiraient de la feuille.",
  lived: (n) => {
    const left = WEEKS - n - 1;
    if (left < 0) return "Quatre-vingt-dix ans, tout en cendre.";
    return `${n.toLocaleString("fr")} ${n < 2 ? "semaine" : "semaines"} en cendre.\n${left === 0 ? "La dernière brûle." : `${left.toLocaleString("fr")} encore ${left === 1 ? "blanche" : "blanches"}.`}`;
  },
  plate: (lived, moments) => `La feuille. ${fr.lived(lived)} ${moments.toLocaleString("fr")} ${moments < 2 ? "moment" : "moments"}.`,
  hint: "Touche la feuille pour changer de semaine. Écris si tu veux, puis touche un mot\u00a0: Entrée prend celui qui a une braise.",
  placed: (name, wait) => (wait > 0 ? `${name}\u00a0: écrit. Le feu y sera dans ${wait.toLocaleString("fr")} ${wait === 1 ? "semaine" : "semaines"}.` : `${name}\u00a0: la braise a pris.`),
  removed: (name, wait) => (wait > 0 ? `${name}\u00a0: gommé.` : `${name}\u00a0: éteint. La cendre reste.`),
  remove: (name, wait) => (wait > 0 ? `Gommer ${name}` : `Éteindre la braise\u00a0: ${name}`),
};

export const WORDS = { en, fr };
