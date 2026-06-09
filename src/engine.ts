import { getFormation } from "./formations";
import type {
  Campaign,
  DraftPick,
  Draw,
  GroupRow,
  HistoricalPlayer,
  MatchEvent,
  MatchResult,
  PlayerRating,
  Style,
  TeamMetrics
} from "./types";

export const mulberry32 = (seed: number) => {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
};

const clamp = (value: number, minimum = 0, maximum = 100) =>
  Math.max(minimum, Math.min(maximum, value));

const average = (values: number[], fallback: number) =>
  values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : fallback;

export const compatibleSlots = (
  player: HistoricalPlayer,
  formationId: string,
  picks: DraftPick[]
) => {
  const occupied = new Set(picks.map((pick) => pick.slotId));
  return getFormation(formationId).slots.filter((slot) => {
    if (occupied.has(slot.id)) return false;
    if (slot.label === "ALA") {
      const isLeft = slot.x < 50;
      const wingPositions = isLeft ? ["ALE", "LE", "ME"] : ["ALD", "LD", "MD"];
      return player.positions.some((position) => wingPositions.includes(position));
    }
    if (slot.label === "CA") {
      return player.positions.includes("CA") || player.positions.includes("SA");
    }
    if (slot.label === "MEI") {
      return player.positions.includes("MEI") || player.positions.includes("SA");
    }
    return player.positions.includes(slot.label);
  });
};

export const drawCombination = (
  players: HistoricalPlayer[],
  formationId: string,
  picks: DraftPick[],
  seed: number,
  keep?: Partial<Draw>
): Draw | null => {
  const chosenPeople = new Set(picks.map((pick) => pick.player.personId));
  const eligible = players.filter(
    (player) =>
      player.year >= 1950 &&
      player.year <= 2026 &&
      !chosenPeople.has(player.personId) &&
      compatibleSlots(player, formationId, picks).length > 0 &&
      (keep?.teamId === undefined || player.teamId === keep.teamId) &&
      (keep?.year === undefined || player.year === keep.year)
  );
  const combinations = Array.from(
    new Map(
      eligible.map((player) => [
        `${player.teamId}-${player.year}`,
        { teamId: player.teamId, year: player.year }
      ])
    ).values()
  );
  if (!combinations.length) return null;
  return combinations[Math.floor(mulberry32(seed)() * combinations.length)];
};

export const calculateMetrics = (picks: DraftPick[], style: Style): TeamMetrics => {
  const empty = {
    overall: 0,
    attack: 0,
    defense: 0,
    midfield: 0,
    speed: 0,
    creativity: 0,
    experience: 0,
    chemistry: 0
  };
  if (!picks.length) return empty;

  const all = picks.map((pick) => pick.player.overall);
  const forwards = picks.filter((pick) => pick.player.sector === "FWD").map((pick) => pick.player.overall);
  const midfielders = picks.filter((pick) => pick.player.sector === "MID").map((pick) => pick.player.overall);
  const defenders = picks.filter((pick) => ["DEF", "GK"].includes(pick.player.sector)).map((pick) => pick.player.overall);
  const baseline = average(all, 0);
  const attackShift = style === "Ofensivo" ? 4 : style === "Defensivo" ? -3 : 0;
  const defenseShift = style === "Defensivo" ? 4 : style === "Ofensivo" ? -3 : 0;
  const yearSpread = Math.max(...picks.map((pick) => pick.player.year)) - Math.min(...picks.map((pick) => pick.player.year));
  const uniqueTeams = new Set(picks.map((pick) => pick.player.teamId)).size;

  return {
    overall: Math.round(baseline),
    attack: Math.round(clamp(average(forwards, baseline) * 0.7 + average(midfielders, baseline) * 0.3 + attackShift)),
    defense: Math.round(clamp(average(defenders, baseline) * 0.75 + average(midfielders, baseline) * 0.25 + defenseShift)),
    midfield: Math.round(clamp(average(midfielders, baseline) + (style === "Equilibrado" ? 2 : 0))),
    speed: Math.round(clamp(baseline - 2 + average(picks.map((pick) => (pick.player.year >= 1990 ? 4 : 0)), 0))),
    creativity: Math.round(clamp(average([...midfielders, ...forwards], baseline) + 1)),
    experience: Math.round(clamp(65 + average(picks.map((pick) => Math.min(7, pick.player.appearances) * 3.5), 0))),
    chemistry: Math.round(clamp(92 - uniqueTeams * 1.7 - yearSpread * 0.08 + picks.length))
  };
};

interface Opponent {
  name: string;
  year: number;
  attack: number;
  midfield: number;
  defense: number;
  star: string;
}

const opponents: Opponent[] = [
  { name: "Uruguai", year: 1950, attack: 85, midfield: 87, defense: 88, star: "Ghiggia" },
  { name: "Brasil", year: 1970, attack: 95, midfield: 93, defense: 87, star: "Pelé" },
  { name: "Países Baixos", year: 1974, attack: 91, midfield: 94, defense: 86, star: "Cruyff" },
  { name: "Argentina", year: 1986, attack: 92, midfield: 91, defense: 84, star: "Maradona" },
  { name: "Itália", year: 1982, attack: 88, midfield: 88, defense: 94, star: "Rossi" },
  { name: "Alemanha", year: 1990, attack: 89, midfield: 91, defense: 92, star: "Matthäus" },
  { name: "França", year: 1998, attack: 88, midfield: 94, defense: 94, star: "Zidane" },
  { name: "Brasil", year: 2002, attack: 95, midfield: 88, defense: 89, star: "Ronaldo" },
  { name: "Espanha", year: 2010, attack: 90, midfield: 96, defense: 92, star: "Iniesta" },
  { name: "Alemanha", year: 2014, attack: 93, midfield: 94, defense: 90, star: "Müller" },
  { name: "Croácia", year: 2018, attack: 88, midfield: 93, defense: 87, star: "Modrić" },
  { name: "Argentina", year: 2022, attack: 93, midfield: 91, defense: 89, star: "Messi" },
  { name: "México", year: 1986, attack: 82, midfield: 83, defense: 82, star: "Sánchez" },
  { name: "Estados Unidos", year: 2002, attack: 80, midfield: 81, defense: 80, star: "Donovan" },
  { name: "Marrocos", year: 2022, attack: 84, midfield: 87, defense: 92, star: "Hakimi" },
  { name: "Portugal", year: 2006, attack: 89, midfield: 91, defense: 88, star: "Figo" }
];

const poisson = (lambda: number, random: () => number) => {
  const limit = Math.exp(-lambda);
  let product = 1;
  let count = 0;
  do {
    count += 1;
    product *= random();
  } while (product > limit && count < 8);
  return count - 1;
};

const weightedPlayer = (
  picks: DraftPick[],
  random: () => number,
  role: "score" | "assist" = "score",
  excluded?: string
) => {
  const weighted = picks.flatMap((pick) => {
    if (pick.player.name === excluded) return [];
    const scoreWeight = pick.player.sector === "FWD" ? 6 : pick.player.sector === "MID" ? 3 : pick.player.sector === "DEF" ? 1 : 0;
    const assistWeight = pick.player.sector === "MID" ? 6 : pick.player.sector === "FWD" ? 3 : pick.player.sector === "DEF" ? 1 : 0;
    return Array.from({ length: role === "score" ? scoreWeight : assistWeight }, () => pick.player.name);
  });
  return weighted[Math.floor(random() * weighted.length)] ?? picks[0].player.name;
};

const makeRatings = (
  picks: DraftPick[],
  scorers: string[],
  assists: string[],
  won: boolean,
  random: () => number
): PlayerRating[] =>
  picks
    .map((pick) => ({
      player: pick.player.name,
      rating: Number(clamp(
        6.1 +
        (pick.player.overall - 75) * 0.045 +
        scorers.filter((name) => name === pick.player.name).length * 1.25 +
        assists.filter((name) => name === pick.player.name).length * 0.65 +
        (won ? 0.35 : -0.15) +
        random() * 0.7,
        5,
        10
      ).toFixed(1))
    }))
    .sort((a, b) => b.rating - a.rating);

const simulateMatch = (
  stage: string,
  opponent: Opponent,
  metrics: TeamMetrics,
  picks: DraftPick[],
  random: () => number,
  knockout: boolean,
  difficultyBoost: number
): MatchResult => {
  const opponentOverall = average([opponent.attack, opponent.midfield, opponent.defense], 85) + difficultyBoost;
  const ourLambda = Math.max(
    0.3,
    1.3 + (metrics.attack + metrics.creativity * 0.15 + metrics.chemistry * 0.08 - opponent.defense - difficultyBoost - 7) / 18
  );
  const theirLambda = Math.max(0.25, 1.15 + (opponent.attack + difficultyBoost - metrics.defense) / 18);
  let ourGoals = poisson(ourLambda, random);
  let theirGoals = poisson(theirLambda, random);
  let penalties: string | undefined;

  if (knockout && ourGoals === theirGoals) {
    if (random() < 0.44) {
      if (random() < 0.5 + (metrics.overall - opponentOverall) / 100) ourGoals += 1;
      else theirGoals += 1;
    }
    if (ourGoals === theirGoals) {
      const wonShootout = random() < 0.52 + (metrics.experience - opponentOverall) / 150;
      penalties = wonShootout ? "5–4 nos pênaltis" : "4–5 nos pênaltis";
    }
  }

  const won = ourGoals > theirGoals || (ourGoals === theirGoals && Boolean(penalties?.startsWith("5")));
  const scorers = Array.from({ length: ourGoals }, () => weightedPlayer(picks, random, "score"));
  const assists = scorers.map((scorer) => random() < 0.78 ? weightedPlayer(picks, random, "assist", scorer) : "");
  const possession = Math.round(clamp(50 + (metrics.midfield - opponent.midfield) * 0.65 + (random() - 0.5) * 8, 35, 65));
  const shots = Math.max(3, Math.round(8 + ourLambda * 3 + random() * 5));
  const theirShots = Math.max(3, Math.round(8 + theirLambda * 3 + random() * 5));
  const shotsOnTarget = Math.min(shots, Math.max(ourGoals, Math.round(shots * (0.3 + random() * 0.18))));
  const theirOnTarget = Math.min(theirShots, Math.max(theirGoals, Math.round(theirShots * (0.3 + random() * 0.18))));
  const eventMinutes = Array.from({ length: ourGoals + theirGoals }, () => 4 + Math.floor(random() * 86)).sort((a, b) => a - b);
  const events: MatchEvent[] = [];
  let ourIndex = 0;
  let theirIndex = 0;
  eventMinutes.forEach((minute, index) => {
    const ours = ourIndex < ourGoals && (theirIndex >= theirGoals || random() < 0.55);
    if (ours) {
      const scorer = scorers[ourIndex];
      const assist = assists[ourIndex];
      events.push({ minute, type: "goal", side: "ours", text: `${scorer}${assist ? ` recebe de ${assist}` : " aproveita a sobra"}. GOL!` });
      ourIndex += 1;
    } else {
      events.push({ minute, type: "goal", side: "theirs", text: `${opponent.star} marca para ${opponent.name}.` });
      theirIndex += 1;
    }
  });
  if (shots > 10) events.push({ minute: 34 + Math.floor(random() * 35), type: "chance", side: "ours", text: `${weightedPlayer(picks, random, "score")} finaliza com perigo.` });
  events.sort((a, b) => a.minute - b.minute);

  return {
    stage,
    opponent: opponent.name,
    opponentYear: opponent.year,
    ourGoals,
    theirGoals,
    penalties,
    scorers,
    assists: assists.filter(Boolean),
    stats: {
      possession: [possession, 100 - possession],
      shots: [shots, theirShots],
      shotsOnTarget: [shotsOnTarget, theirOnTarget],
      xg: [Number((ourLambda + random() * 0.45).toFixed(1)), Number((theirLambda + random() * 0.45).toFixed(1))],
      cards: [Math.floor(random() * 4), Math.floor(random() * 4)]
    },
    events,
    ratings: makeRatings(picks, scorers, assists, won, random),
    won
  };
};

const makeGroupTable = (matches: MatchResult[], random: () => number) => {
  const user: GroupRow = { team: "Seu time", points: 0, played: 3, goalsFor: 0, goalsAgainst: 0 };
  matches.forEach((match) => {
    user.goalsFor += match.ourGoals;
    user.goalsAgainst += match.theirGoals;
    user.points += match.ourGoals > match.theirGoals ? 3 : match.ourGoals === match.theirGoals ? 1 : 0;
  });
  const others = matches.map((match) => {
    const gf = match.theirGoals + Math.floor(random() * 5);
    const ga = match.ourGoals + Math.floor(random() * 5);
    return {
      team: `${match.opponent} ${match.opponentYear}`,
      points: (match.theirGoals > match.ourGoals ? 3 : match.theirGoals === match.ourGoals ? 1 : 0) + Math.floor(random() * 7),
      played: 3,
      goalsFor: gf,
      goalsAgainst: ga
    };
  });
  return [user, ...others].sort(
    (a, b) => b.points - a.points || (b.goalsFor - b.goalsAgainst) - (a.goalsFor - a.goalsAgainst) || b.goalsFor - a.goalsFor
  );
};

const leader = (names: string[], fallback: string) => {
  const counts = new Map<string, number>();
  names.forEach((name) => counts.set(name, (counts.get(name) ?? 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? fallback;
};

export const simulateCampaign = (
  picks: DraftPick[],
  style: Style,
  seed: number
): Campaign => {
  const random = mulberry32(seed);
  const metrics = calculateMetrics(picks, style);
  const shuffled = [...opponents].sort(() => random() - 0.5);
  const matches: MatchResult[] = [];

  shuffled.slice(0, 3).forEach((opponent, index) => {
    matches.push(simulateMatch(`Fase de grupos · Jogo ${index + 1}`, opponent, metrics, picks, random, false, 0));
  });

  const rows = makeGroupTable(matches, random);
  const position = rows.findIndex((row) => row.team === "Seu time") + 1;
  const qualified = position === 1 && rows[position - 1].points === 9;
  let result = "Eliminado na fase de grupos";

  if (qualified) {
    const stages = ["16 avos de final", "Oitavas de final", "Quartas de final", "Semifinal", "Final"];
    for (let index = 0; index < stages.length; index += 1) {
      const match = simulateMatch(stages[index], shuffled[index + 3], metrics, picks, random, true, index * 1.2);
      matches.push(match);
      if (!match.won) {
        result =
          index === 4 ? "Vice-campeão" :
          index === 3 ? "Semifinalista" :
          index === 2 ? "Quartas de final" :
          index === 1 ? "Oitavas de final" :
          "16 avos";
        break;
      }
      if (index === 4) result = "Campeão Mundial";
    }
  }

  const fallback = picks[0].player.name;
  const allRatings = new Map<string, number[]>();
  matches.flatMap((match) => match.ratings).forEach(({ player, rating }) => {
    allRatings.set(player, [...(allRatings.get(player) ?? []), rating]);
  });
  const bestPlayer = [...allRatings.entries()]
    .map(([name, ratings]) => [name, average(ratings, 0)] as const)
    .sort((a, b) => b[1] - a[1])[0]?.[0] ?? fallback;

  return {
    matches,
    result,
    goalsFor: matches.reduce((sum, match) => sum + match.ourGoals, 0),
    goalsAgainst: matches.reduce((sum, match) => sum + match.theirGoals, 0),
    topScorer: leader(matches.flatMap((match) => match.scorers), fallback),
    topAssist: leader(matches.flatMap((match) => match.assists), fallback),
    bestPlayer,
    mvp: bestPlayer,
    wins: matches.filter((match) => match.won).length,
    losses: matches.filter((match) => !match.won && (match.ourGoals !== match.theirGoals || match.penalties)).length,
    groupTable: { name: "Grupo L", rows }
  };
};
