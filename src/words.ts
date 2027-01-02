import type { Category } from "./life.ts";
import type { StyleName } from "./styles/index.ts";

/** The words each style chooses for itself: what it calls a week, a moment and a whole life. The others are here. */
export type StyleWords = {
  title: string;
  /** Under the title, before there is a life. */
  intro: string;
  /** Under the title: how many weeks are over. */
  lived(weeks: number): string;
  build: string;
  mine: string;
  thisWeek: string;
  admire: string;
  back: string;
  all: string;
  imported: string;
  noScene: string;
  /** What waits in the field, for a week that is over, the one in progress and one to come. */
  past: string;
  present: string;
  future: string;
  hint: string;
  /** `wait`: in how many weeks that one comes, none once it is there. */
  placed(name: string, wait: number): string;
  removed(name: string, wait: number): string;
  remove(name: string, wait: number): string;
  /** What the drawing shows, for who cannot see it. */
  plate(lived: number, moments: number): string;
  offPlate(birth: string): string;
  birthTooOld: string;
  birthMoments: string;
};

const en = {
  birth: "Date of birth",
  correct: "Change the date",
  cancel: "Cancel",
  previous: "Previous week",
  next: "Next week",
  goTo: "Go to a date",
  moment: "A moment of the chosen week, in a few words",
  undo: "Undo",
  undone: "Undone.",
  fixBirth: "Change my date of birth",
  close: "Close",
  export: "Export",
  import: "Import",
  keep: "Keep it as it is",
  replace: "Replace it",
  notALife: "This file is not a life exported from Memento Mori: nothing has changed.",
  private: "Everything stays in this browser, which can erase it.",
  advice: "Export your life to keep a copy of it.",
  demo: "This life is invented. Try things out: nothing you change is kept.",
  shared: "This life comes from a link. Try things out: nothing you change is kept.",
  opening: "Opening this life…",
  unopened: "This life cannot be opened. Check the address of the file, and that its site lets others read it.",
  onServer: "Everything stays in a file, on your own server.",
  offline: "Your server cannot be reached: your life cannot be changed for now.",
  outdated: "Your life was changed elsewhere in the meantime: your last change here was not kept.",
  dropped: "Your server did not keep your last change.",
  unreadable: "The life saved here cannot be read. Export it to keep the file before you start again.",
  unreadableOnServer: "The life saved here cannot be read. It will be set aside if you start again.",
  notSaved: "This browser refuses to save: export your life.",
  birthMissing: "Give your full date of birth.",
  birthFuture: "This date is still to come.",
  corrected: "Date of birth changed: your moments keep their dates.",
  address: (age: number, week: number) => (age === 0 ? `First year, week ${week}` : `Age ${age}, week ${week}`),
  askReplace: (theirs: number, yours: number) => {
    const has = (n: number) => (n === 0 ? "has no moments" : n === 1 ? "has 1 moment" : `has ${n.toLocaleString("en")} moments`);
    return `Put the life of this file in place of yours? It ${has(theirs)}. Yours, which ${has(yours)}, will be replaced.`;
  },
  /** The button that leads to each style. */
  styles: { bricks: "Light style: Bricks", ash: "Dark style: Ash" } as Record<StyleName, string>,
  notStyled: "This style could not be downloaded. Try again.",
  categories: { family: "Family", love: "Love", studies: "Studies", work: "Work", travel: "Travel", other: "Other" } as Record<Category, string>,
};

const fr: typeof en = {
  birth: "Date de naissance",
  correct: "Changer la date",
  cancel: "Annuler",
  previous: "Semaine précédente",
  next: "Semaine suivante",
  goTo: "Aller à une date",
  moment: "Un moment de la semaine choisie, en quelques mots",
  undo: "Annuler",
  undone: "C’est annulé.",
  fixBirth: "Changer ma date de naissance",
  close: "Fermer",
  export: "Exporter",
  import: "Importer",
  keep: "La garder telle quelle",
  replace: "La remplacer",
  notALife: "Ce fichier n’est pas une vie exportée de Memento Mori\u00a0: rien n’a changé.",
  private: "Tout reste dans ce navigateur, qui peut l’effacer.",
  advice: "Exporte ta vie pour en garder une copie.",
  demo: "Cette vie est inventée. Essaie ce que tu veux\u00a0: rien de ce que tu changes n’est gardé.",
  shared: "Cette vie vient d’un lien. Essaie ce que tu veux\u00a0: rien de ce que tu changes n’est gardé.",
  opening: "Ouverture de cette vie…",
  unopened: "Impossible d’ouvrir cette vie. Vérifie l’adresse du fichier, et que son site autorise les autres à le lire.",
  onServer: "Tout reste dans un fichier, sur ton propre serveur.",
  offline: "Ton serveur ne répond pas\u00a0: impossible de changer ta vie pour l’instant.",
  outdated: "Ta vie a changé ailleurs entre-temps\u00a0: ton dernier changement ici n’a pas été gardé.",
  dropped: "Ton serveur n’a pas gardé ton dernier changement.",
  unreadable: "La vie enregistrée ici est illisible. Exporte-la pour garder le fichier avant de recommencer.",
  unreadableOnServer: "La vie enregistrée ici est illisible. Elle sera mise de côté si tu recommences.",
  notSaved: "Ce navigateur n’enregistre rien\u00a0: exporte ta vie.",
  birthMissing: "Donne ta date de naissance complète.",
  birthFuture: "Cette date n’est pas encore arrivée.",
  corrected: "Date de naissance changée\u00a0: tes moments gardent leurs dates.",
  address: (age, week) => (age === 0 ? `Première année, semaine ${week}` : `${age} an${age > 1 ? "s" : ""}, semaine ${week}`),
  askReplace: (theirs, yours) => {
    const has = (n: number) => (n === 0 ? "n’a aucun moment" : n === 1 ? "a 1 moment" : `a ${n.toLocaleString("fr")} moments`);
    return `Mettre la vie de ce fichier à la place de la tienne\u00a0? Elle ${has(theirs)}. La tienne, qui ${has(yours)}, sera remplacée.`;
  },
  styles: { bricks: "Style clair\u00a0: Briques", ash: "Style sombre\u00a0: Cendre" },
  notStyled: "Ce style n’a pas pu être téléchargé. Réessaie.",
  categories: { family: "Famille", love: "Amour", studies: "Études", work: "Travail", travel: "Voyage", other: "Autre" },
};

export const WORDS = { en, fr };
export type Language = keyof typeof WORDS;
export const isLanguage = (value: unknown): value is Language => value === "en" || value === "fr";
