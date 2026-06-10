import type { Formation, Sector } from "./types";

type PositionedSlot = [label: string, sector: Sector, x: number, y: number];

const build = (
  id: string,
  positions: PositionedSlot[],
  lineLengths: number[]
): Formation => {
  let lineStart = 0;
  let lineIndex = 0;

  return {
    id,
    label: id,
    slots: [
      { id: "GOL", label: "GOL", sector: "GK", x: 50, y: 91 },
      ...positions.map(([label, sector, x, y], index) => {
        while (index >= lineStart + lineLengths[lineIndex]) {
          lineStart += lineLengths[lineIndex];
          lineIndex += 1;
        }
        return {
          id: `${label}-${lineIndex}-${index - lineStart}`,
          label,
          sector,
          x,
          y
        };
      })
    ]
  };
};

export const formations: Formation[] = [
  build("4-3-3", [
    ["LE", "DEF", 14, 72], ["ZAG", "DEF", 38, 77], ["ZAG", "DEF", 62, 77], ["LD", "DEF", 86, 72],
    ["ME", "MID", 26, 47], ["VOL", "MID", 50, 57], ["MD", "MID", 74, 47],
    ["PE", "FWD", 17, 20], ["CA", "FWD", 50, 14], ["PD", "FWD", 83, 20]
  ], [4, 3, 3]),
  build("4-4-2", [
    ["LE", "DEF", 14, 73], ["ZAG", "DEF", 38, 78], ["ZAG", "DEF", 62, 78], ["LD", "DEF", 86, 73],
    ["ME", "MID", 15, 45], ["MC", "MID", 39, 51], ["MC", "MID", 61, 51], ["MD", "MID", 85, 45],
    ["CA", "FWD", 38, 18], ["CA", "FWD", 62, 18]
  ], [4, 4, 2]),
  build("4-2-3-1", [
    ["LE", "DEF", 14, 74], ["ZAG", "DEF", 38, 79], ["ZAG", "DEF", 62, 79], ["LD", "DEF", 86, 74],
    ["VOL", "MID", 36, 59], ["VOL", "MID", 64, 59],
    ["ME", "MID", 18, 38], ["MEI", "MID", 50, 42], ["MD", "MID", 82, 38],
    ["CA", "FWD", 50, 16]
  ], [4, 2, 3, 1]),
  build("4-2-4", [
    ["LE", "DEF", 14, 74], ["ZAG", "DEF", 38, 79], ["ZAG", "DEF", 62, 79], ["LD", "DEF", 86, 74],
    ["MC", "MID", 38, 53], ["MC", "MID", 62, 53],
    ["PE", "FWD", 13, 21], ["CA", "FWD", 39, 16], ["CA", "FWD", 61, 16], ["PD", "FWD", 87, 21]
  ], [4, 2, 4]),
  build("3-5-2", [
    ["ZAG", "DEF", 27, 76], ["ZAG", "DEF", 50, 80], ["ZAG", "DEF", 73, 76],
    ["ALA", "MID", 11, 48], ["MC", "MID", 33, 47], ["VOL", "MID", 50, 59], ["MC", "MID", 67, 47], ["ALA", "MID", 89, 48],
    ["CA", "FWD", 39, 18], ["CA", "FWD", 61, 18]
  ], [3, 5, 2]),
  build("5-3-2", [
    ["ALA", "DEF", 10, 67], ["ZAG", "DEF", 29, 77], ["ZAG", "DEF", 50, 81], ["ZAG", "DEF", 71, 77], ["ALA", "DEF", 90, 67],
    ["MC", "MID", 29, 48], ["VOL", "MID", 50, 57], ["MC", "MID", 71, 48],
    ["CA", "FWD", 39, 19], ["CA", "FWD", 61, 19]
  ], [5, 3, 2]),
  build("4-5-1", [
    ["LE", "DEF", 14, 74], ["ZAG", "DEF", 38, 79], ["ZAG", "DEF", 62, 79], ["LD", "DEF", 86, 74],
    ["ME", "MID", 13, 43], ["MC", "MID", 32, 49], ["VOL", "MID", 50, 58], ["MC", "MID", 68, 49], ["MD", "MID", 87, 43],
    ["CA", "FWD", 50, 17]
  ], [4, 5, 1]),
  build("3-4-3", [
    ["ZAG", "DEF", 27, 76], ["ZAG", "DEF", 50, 80], ["ZAG", "DEF", 73, 76],
    ["ME", "MID", 13, 49], ["MC", "MID", 39, 54], ["MC", "MID", 61, 54], ["MD", "MID", 87, 49],
    ["PE", "FWD", 18, 21], ["CA", "FWD", 50, 15], ["PD", "FWD", 82, 21]
  ], [3, 4, 3])
];

export const getFormation = (id: string) =>
  formations.find((formation) => formation.id === id) ?? formations[0];
