import { describe, expect, it } from "vitest";
import { calculateMetrics, compatibleSlots, drawCombination, simulateCampaign } from "./engine";
import { getFormation, getStyledFormationSlots } from "./formations";
import { calculateHistoricalOverall } from "./data";
import type { DraftPick, HistoricalPlayer } from "./types";

const player = (
  id: string,
  sector: HistoricalPlayer["sector"],
  overall = 80,
  teamId = "BRA",
  year = 1970,
  positions?: string[]
): HistoricalPlayer => ({
  id,
  personId: id,
  name: `Jogador ${id}`,
  teamId,
  team: "Brasil",
  year,
  sector,
  positions: positions ?? (
    sector === "GK" ? ["GOL"] :
    sector === "DEF" ? ["ZAG"] :
    sector === "MID" ? ["MC"] :
    ["CA"]
  ),
  overall,
  goals: 0,
  appearances: 5,
  shirtNumber: 10
});

const fullTeam = (): DraftPick[] => {
  const sectors: HistoricalPlayer["sector"][] = [
    "GK", "DEF", "DEF", "DEF", "DEF", "MID", "MID", "MID", "FWD", "FWD", "FWD"
  ];
  const slotIds = [
    "GOL", "LE-0-0", "ZAG-0-1", "ZAG-0-2", "LD-0-3",
    "ME-1-0", "VOL-1-1", "MD-1-2", "PE-2-0", "CA-2-1", "PD-2-2"
  ];
  return sectors.map((sector, index) => ({
    slotId: slotIds[index],
    player: player(String(index), sector, 82 + (index % 5))
  }));
};

describe("regras do draft", () => {
  it("distribui a formação com profundidade e largura realistas", () => {
    const formation = getFormation("4-3-3");
    const leftBack = formation.slots.find((slot) => slot.label === "LE")!;
    const centerBack = formation.slots.find((slot) => slot.label === "ZAG")!;
    const winger = formation.slots.find((slot) => slot.label === "PE")!;
    const striker = formation.slots.find((slot) => slot.label === "CA")!;

    expect(leftBack.x).toBeLessThan(centerBack.x);
    expect(leftBack.y).toBeLessThan(centerBack.y);
    expect(winger.x).toBeLessThan(25);
    expect(striker.y).toBeLessThan(winger.y);
  });

  it("reposiciona as linhas conforme o estilo tático", () => {
    const balanced = getStyledFormationSlots("4-3-3", "Equilibrado");
    const defensive = getStyledFormationSlots("4-3-3", "Defensivo");
    const offensive = getStyledFormationSlots("4-3-3", "Ofensivo");
    const byLabel = (slots: typeof balanced, label: string) =>
      slots.find((slot) => slot.label === label)!;

    expect(byLabel(defensive, "VOL").y).toBeGreaterThan(byLabel(balanced, "VOL").y);
    expect(byLabel(defensive, "PE").x).toBeGreaterThan(byLabel(balanced, "PE").x);
    expect(byLabel(offensive, "LE").y).toBeLessThan(byLabel(balanced, "LE").y);
    expect(byLabel(offensive, "PE").x).toBeLessThan(byLabel(balanced, "PE").x);
    expect(byLabel(offensive, "GOL")).toEqual(byLabel(balanced, "GOL"));
  });

  it("aceita apenas vagas livres do mesmo setor", () => {
    const picks: DraftPick[] = [{ slotId: "LE-0-0", player: player("d1", "DEF") }];
    const slots = compatibleSlots(player("d2", "DEF"), "4-3-3", picks);
    expect(slots).toHaveLength(2);
    expect(slots.some((slot) => slot.id === "LE-0-0")).toBe(false);
  });

  it("não permite zagueiro puro na lateral", () => {
    const slots = compatibleSlots(player("zag", "DEF", 80, "BRA", 1970, ["ZAG"]), "4-3-3", []);
    expect(slots.map((slot) => slot.label)).toEqual(["ZAG", "ZAG"]);
  });

  it("permite defensor versátil apenas nas posições declaradas", () => {
    const slots = compatibleSlots(player("versatil", "DEF", 80, "BRA", 1970, ["ZAG", "LD"]), "4-3-3", []);
    expect(slots.map((slot) => slot.label)).toEqual(["ZAG", "ZAG", "LD"]);
    expect(slots.some((slot) => slot.label === "LE")).toBe(false);
  });

  it("não sorteia edição anterior a 1950 nem jogador já escolhido", () => {
    const old = player("old", "FWD", 70, "URU", 1938);
    const valid = player("valid", "FWD", 80, "BRA", 1970);
    const picks: DraftPick[] = [{ slotId: "PE-2-0", player: player("used", "FWD") }];
    for (const seed of [1, 20, 300, 4000]) {
      expect(drawCombination([old, valid], "4-3-3", picks, seed)).toEqual({
        teamId: "BRA",
        year: 1970
      });
    }
  });

  it("mantém o sorteio reproduzível para a mesma seed", () => {
    const pool = [
      player("a", "GK", 80, "BRA", 1970),
      player("b", "GK", 80, "ITA", 1982),
      player("c", "GK", 80, "FRA", 1998)
    ];
    expect(drawCombination(pool, "4-3-3", [], 42)).toEqual(
      drawCombination(pool, "4-3-3", [], 42)
    );
  });
});

describe("métricas e Copa", () => {
  it("valoriza o desempenho do jogador na edição da Copa", () => {
    const reserve = calculateHistoricalOverall({
      sector: "FWD", appearances: 1, starts: 0, goals: 0,
      bestStage: 0, pedigree: 2, noise: 0
    });
    const starter = calculateHistoricalOverall({
      sector: "FWD", appearances: 6, starts: 6, goals: 3,
      bestStage: 8, pedigree: 7, noise: 0
    });
    const scoringDefender = calculateHistoricalOverall({
      sector: "DEF", appearances: 6, starts: 6, goals: 1,
      bestStage: 6, pedigree: 5, noise: 0
    });

    expect(reserve).toBeGreaterThanOrEqual(70);
    expect(starter).toBeGreaterThanOrEqual(93);
    expect(scoringDefender).toBeGreaterThanOrEqual(90);
    expect(starter).toBeGreaterThan(reserve);
  });

  it("redistribui força conforme o estilo", () => {
    const picks = fullTeam();
    const defensive = calculateMetrics(picks, "Defensivo");
    const offensive = calculateMetrics(picks, "Ofensivo");
    expect(defensive.defense).toBeGreaterThan(offensive.defense);
    expect(offensive.attack).toBeGreaterThan(defensive.attack);
    expect(defensive.overall).toBe(offensive.overall);
  });

  it("gera a mesma campanha para a mesma seed", () => {
    const first = simulateCampaign(fullTeam(), "Equilibrado", 2026);
    const second = simulateCampaign(fullTeam(), "Equilibrado", 2026);
    expect(first).toEqual(second);
    expect(first.matches.length).toBeGreaterThanOrEqual(3);
    expect(first.matches.length).toBeLessThanOrEqual(8);
    expect(first.groupTable?.rows).toHaveLength(4);
    expect(first.matches[0].stats.possession[0] + first.matches[0].stats.possession[1]).toBe(100);
    expect(first.matches[0].ratings).toHaveLength(11);
  });
});
