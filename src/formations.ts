import type { Formation, FormationSlot, Sector } from "./types";

const slot = (
  id: string,
  label: string,
  sector: Sector,
  x: number,
  y: number
): FormationSlot => ({ id, label, sector, x, y });

const build = (
  id: string,
  lines: Array<Array<[string, Sector]>>
): Formation => {
  const slots: FormationSlot[] = [slot("GOL", "GOL", "GK", 50, 89)];
  const ys = lines.length === 3 ? [69, 43, 17] : [72, 54, 35, 16];
  lines.forEach((line, lineIndex) => {
    const count = line.length;
    line.forEach(([label, sector], index) => {
      const x = count === 1 ? 50 : 14 + (72 / (count - 1)) * index;
      slots.push(slot(`${label}-${lineIndex}-${index}`, label, sector, x, ys[lineIndex]));
    });
  });
  return { id, label: id, slots };
};

export const formations: Formation[] = [
  build("4-3-3", [
    [["LE", "DEF"], ["ZAG", "DEF"], ["ZAG", "DEF"], ["LD", "DEF"]],
    [["ME", "MID"], ["VOL", "MID"], ["MD", "MID"]],
    [["PE", "FWD"], ["CA", "FWD"], ["PD", "FWD"]]
  ]),
  build("4-4-2", [
    [["LE", "DEF"], ["ZAG", "DEF"], ["ZAG", "DEF"], ["LD", "DEF"]],
    [["ME", "MID"], ["MC", "MID"], ["MC", "MID"], ["MD", "MID"]],
    [["CA", "FWD"], ["CA", "FWD"]]
  ]),
  build("4-2-3-1", [
    [["LE", "DEF"], ["ZAG", "DEF"], ["ZAG", "DEF"], ["LD", "DEF"]],
    [["VOL", "MID"], ["VOL", "MID"]],
    [["ME", "MID"], ["MEI", "MID"], ["MD", "MID"]],
    [["CA", "FWD"]]
  ]),
  build("4-2-4", [
    [["LE", "DEF"], ["ZAG", "DEF"], ["ZAG", "DEF"], ["LD", "DEF"]],
    [["MC", "MID"], ["MC", "MID"]],
    [["PE", "FWD"], ["CA", "FWD"], ["CA", "FWD"], ["PD", "FWD"]]
  ]),
  build("3-5-2", [
    [["ZAG", "DEF"], ["ZAG", "DEF"], ["ZAG", "DEF"]],
    [["ALA", "MID"], ["MC", "MID"], ["VOL", "MID"], ["MC", "MID"], ["ALA", "MID"]],
    [["CA", "FWD"], ["CA", "FWD"]]
  ]),
  build("5-3-2", [
    [["ALA", "DEF"], ["ZAG", "DEF"], ["ZAG", "DEF"], ["ZAG", "DEF"], ["ALA", "DEF"]],
    [["MC", "MID"], ["VOL", "MID"], ["MC", "MID"]],
    [["CA", "FWD"], ["CA", "FWD"]]
  ]),
  build("4-5-1", [
    [["LE", "DEF"], ["ZAG", "DEF"], ["ZAG", "DEF"], ["LD", "DEF"]],
    [["ME", "MID"], ["MC", "MID"], ["VOL", "MID"], ["MC", "MID"], ["MD", "MID"]],
    [["CA", "FWD"]]
  ]),
  build("3-4-3", [
    [["ZAG", "DEF"], ["ZAG", "DEF"], ["ZAG", "DEF"]],
    [["ME", "MID"], ["MC", "MID"], ["MC", "MID"], ["MD", "MID"]],
    [["PE", "FWD"], ["CA", "FWD"], ["PD", "FWD"]]
  ])
];

export const getFormation = (id: string) =>
  formations.find((formation) => formation.id === id) ?? formations[0];
