import type { HistoricalPlayer, Sector } from "./types";

type CsvRow = Record<string, string>;

const parseCsv = (text: string): CsvRow[] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell);
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const [headers, ...values] = rows;
  return values.map((valuesRow) =>
    Object.fromEntries(headers.map((header, index) => [header, valuesRow[index] ?? ""]))
  );
};

const getText = async (path: string) => {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Falha ao carregar ${path}`);
  return response.text();
};

const positionMap: Record<string, Sector> = {
  GK: "GK",
  DF: "DEF",
  MF: "MID",
  FW: "FWD"
};

const normalizeName = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const curatedPositions: Record<string, string[]> = {
  "paolo maldini": ["LE", "ZAG"],
  "franz beckenbauer": ["ZAG", "VOL"],
  "cafu": ["LD", "ALD"],
  "roberto carlos": ["LE", "ALE"],
  "philipp lahm": ["LD", "LE", "VOL"],
  "lilian thuram": ["LD", "ZAG"],
  "sergio ramos": ["ZAG", "LD"],
  "carles puyol": ["ZAG", "LD"],
  "fabio cannavaro": ["ZAG"],
  "franco baresi": ["ZAG"],
  "bobby moore": ["ZAG"],
  "alessandro nesta": ["ZAG"],
  "marcel desailly": ["ZAG", "VOL"],
  "ronald koeman": ["ZAG", "VOL"],
  "daniel passarella": ["ZAG"],
  "gaetano scirea": ["ZAG"],
  "javier zanetti": ["LD", "LE", "ALD"],
  "ashley cole": ["LE"],
  "marcelo": ["LE", "ALE"],
  "dani alves": ["LD", "ALD"],
  "nilton santos": ["LE"],
  "djalma santos": ["LD"],
  "carlos alberto": ["LD", "ZAG"],
  "casemiro": ["VOL"],
  "claude makelele": ["VOL"],
  "lothar matthaus": ["VOL", "MC"],
  "xavi": ["MC", "MEI"],
  "andres iniesta": ["MC", "MEI", "ME"],
  "zinedine zidane": ["MEI", "MC"],
  "luka modric": ["MC", "MEI"],
  "toni kroos": ["MC"],
  "andrea pirlo": ["VOL", "MC"],
  "dunga": ["VOL"],
  "gilberto silva": ["VOL"],
  "patrick vieira": ["VOL", "MC"],
  "ruud gullit": ["MEI", "MC", "CA"],
  "johan cruyff": ["MEI", "PE", "CA"],
  "diego maradona": ["MEI", "SA"],
  "pele": ["MEI", "SA", "CA"],
  "lionel messi": ["PD", "SA", "MEI"],
  "cristiano ronaldo": ["PE", "CA"],
  "ronaldo": ["CA"],
  "romario": ["CA"],
  "miroslav klose": ["CA"],
  "gerd muller": ["CA"],
  "robert lewandowski": ["CA"],
  "thierry henry": ["PE", "CA"],
  "ronaldinho": ["MEI", "PE"],
  "neymar": ["PE", "MEI"],
  "garrincha": ["PD"],
  "rivaldo": ["MEI", "PE"],
  "kylian mbappe": ["PE", "CA"],
  "arjen robben": ["PD"],
  "franck ribery": ["PE"],
  "luis figo": ["PD", "MD"],
  "david beckham": ["MD", "MC"],
  "angel di maria": ["MD", "PD", "ME"],
  "thomas muller": ["SA", "PD", "CA"]
};

const inferPositions = (
  name: string,
  sector: Sector,
  shirtNumber: number,
  playerId: string
) => {
  const curated = curatedPositions[normalizeName(name)];
  if (curated) return curated;
  if (sector === "GK") return ["GOL"];

  if (sector === "DEF") {
    if (shirtNumber === 2) return ["LD"];
    if (shirtNumber === 3) return ["LE"];
    if (shirtNumber === 6) return ["ZAG", "LE"];
    if (shirtNumber === 4 || shirtNumber === 5) return ["ZAG"];
    const role = stableNoise(`${playerId}-def`) % 5;
    if (role === 0) return ["LD"];
    if (role === 1) return ["LE"];
    if (role === 2) return ["ZAG", "LD"];
    if (role === 3) return ["ZAG", "LE"];
    return ["ZAG"];
  }

  if (sector === "MID") {
    if (shirtNumber === 5 || shirtNumber === 6) return ["VOL"];
    if (shirtNumber === 7) return ["MD"];
    if (shirtNumber === 8) return ["MC"];
    if (shirtNumber === 10) return ["MEI"];
    if (shirtNumber === 11) return ["ME"];
    const role = stableNoise(`${playerId}-mid`) % 6;
    return [["VOL"], ["MC"], ["MEI"], ["ME"], ["MD"], ["VOL", "MC"]][role];
  }

  if (shirtNumber === 7) return ["PD"];
  if (shirtNumber === 9) return ["CA"];
  if (shirtNumber === 10) return ["SA", "MEI"];
  if (shirtNumber === 11) return ["PE"];
  const role = stableNoise(`${playerId}-fwd`) % 5;
  return [["CA"], ["PE"], ["PD"], ["CA", "SA"], ["PE", "PD"]][role];
};

const teamPedigree: Record<string, number> = {
  Brazil: 7,
  Germany: 7,
  Argentina: 6,
  Italy: 6,
  France: 6,
  Spain: 5,
  England: 5,
  Uruguay: 5,
  Netherlands: 5,
  Portugal: 4,
  Croatia: 4,
  Belgium: 4
};

const teamNamesPt: Record<string, string> = {
  Algeria: "Argélia",
  Angola: "Angola",
  Argentina: "Argentina",
  Australia: "Austrália",
  Austria: "Áustria",
  Belgium: "Bélgica",
  Bolivia: "Bolívia",
  "Bosnia and Herzegovina": "Bósnia e Herzegovina",
  Brazil: "Brasil",
  Bulgaria: "Bulgária",
  Cameroon: "Camarões",
  Canada: "Canadá",
  Chile: "Chile",
  China: "China",
  Colombia: "Colômbia",
  "Costa Rica": "Costa Rica",
  Croatia: "Croácia",
  Cuba: "Cuba",
  "Czech Republic": "República Tcheca",
  Czechoslovakia: "Tchecoslováquia",
  Denmark: "Dinamarca",
  "Dutch East Indies": "Índias Orientais Holandesas",
  "East Germany": "Alemanha Oriental",
  Ecuador: "Equador",
  Egypt: "Egito",
  "El Salvador": "El Salvador",
  England: "Inglaterra",
  France: "França",
  Germany: "Alemanha",
  Ghana: "Gana",
  Greece: "Grécia",
  Haiti: "Haiti",
  Honduras: "Honduras",
  Hungary: "Hungria",
  Iceland: "Islândia",
  Indonesia: "Indonésia",
  Iran: "Irã",
  Iraq: "Iraque",
  Israel: "Israel",
  Italy: "Itália",
  "Ivory Coast": "Costa do Marfim",
  Jamaica: "Jamaica",
  Japan: "Japão",
  Kuwait: "Kuwait",
  Mexico: "México",
  Morocco: "Marrocos",
  Netherlands: "Países Baixos",
  "New Zealand": "Nova Zelândia",
  Nigeria: "Nigéria",
  "North Korea": "Coreia do Norte",
  "Northern Ireland": "Irlanda do Norte",
  Norway: "Noruega",
  Panama: "Panamá",
  Paraguay: "Paraguai",
  Peru: "Peru",
  Poland: "Polônia",
  Portugal: "Portugal",
  "Republic of Ireland": "Irlanda",
  Qatar: "Catar",
  Romania: "Romênia",
  Russia: "Rússia",
  "Saudi Arabia": "Arábia Saudita",
  Scotland: "Escócia",
  Senegal: "Senegal",
  Serbia: "Sérvia",
  Slovakia: "Eslováquia",
  Slovenia: "Eslovênia",
  "South Africa": "África do Sul",
  "South Korea": "Coreia do Sul",
  "Soviet Union": "União Soviética",
  Spain: "Espanha",
  Sweden: "Suécia",
  Switzerland: "Suíça",
  Togo: "Togo",
  "Trinidad and Tobago": "Trinidad e Tobago",
  Tunisia: "Tunísia",
  Turkey: "Turquia",
  Ukraine: "Ucrânia",
  "United Arab Emirates": "Emirados Árabes Unidos",
  "United States": "Estados Unidos",
  Uruguay: "Uruguai",
  Wales: "País de Gales",
  Yugoslavia: "Iugoslávia",
  Zaire: "Zaire"
};

const stableNoise = (value: string) => {
  let hash = 2166136261;
  for (const char of value) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash % 8);
};

const stageStrength: Record<string, number> = {
  "group stage": 0,
  "second group stage": 3,
  "round of 16": 2,
  "quarter-final": 4,
  "quarter-finals": 4,
  "semi-final": 6,
  "semi-finals": 6,
  "third-place match": 6,
  "final": 8
};

export const calculateHistoricalOverall = ({
  sector,
  appearances,
  starts,
  goals,
  bestStage,
  pedigree,
  noise
}: {
  sector: Sector;
  appearances: number;
  starts: number;
  goals: number;
  bestStage: number;
  pedigree: number;
  noise: number;
}) => {
  const goalWeight =
    sector === "FWD" ? 2.8 :
    sector === "MID" ? 3.6 :
    sector === "DEF" ? 5 :
    6;
  const participation = Math.min(9, appearances * 1.35);
  const starterImpact = appearances ? Math.min(6, (starts / appearances) * 6) : 0;
  const scoringImpact = Math.min(12, goals * goalWeight);
  const tournamentImpact = Math.min(8, bestStage);
  const pedigreeImpact = Math.min(4, pedigree * 0.55);
  const overall =
    69 + participation + starterImpact + scoringImpact +
    tournamentImpact + pedigreeImpact + noise * 0.22;

  return Math.round(Math.max(70, Math.min(97, overall)));
};

const displayName = (given: string, family: string) => {
  const first = given === "not applicable" ? "" : given;
  return `${first} ${family}`.trim();
};

export const loadHistoricalPlayers = async (): Promise<HistoricalPlayer[]> => {
  const [squadsText, appearancesText, goalsText] = await Promise.all([
    getText("/data/squads.csv"),
    getText("/data/player_appearances.csv"),
    getText("/data/goals.csv")
  ]);

  const appearances = new Map<string, number>();
  const starts = new Map<string, number>();
  const stages = new Map<string, number>();
  for (const row of parseCsv(appearancesText)) {
    const key = `${row.tournament_id}:${row.player_id}`;
    appearances.set(key, (appearances.get(key) ?? 0) + 1);
    starts.set(key, (starts.get(key) ?? 0) + Number(row.starter || 0));
    stages.set(
      key,
      Math.max(stages.get(key) ?? 0, stageStrength[row.stage_name.toLowerCase()] ?? 0)
    );
  }

  const goals = new Map<string, number>();
  for (const row of parseCsv(goalsText)) {
    if (row.own_goal === "1") continue;
    const key = `${row.tournament_id}:${row.player_id}`;
    goals.set(key, (goals.get(key) ?? 0) + 1);
  }

  return parseCsv(squadsText)
    .filter((row) => {
      const year = Number(row.tournament_id.replace("WC-", ""));
      return year >= 1950 && year <= 2022 && row.tournament_name.includes("Men's");
    })
    .map((row) => {
      const year = Number(row.tournament_id.replace("WC-", ""));
      const key = `${row.tournament_id}:${row.player_id}`;
      const playerAppearances = appearances.get(key) ?? 0;
      const playerStarts = starts.get(key) ?? 0;
      const playerGoals = goals.get(key) ?? 0;
      const sector = positionMap[row.position_code] ?? "MID";
      const name = displayName(row.given_name, row.family_name);
      const shirtNumber = Number(row.shirt_number) || 0;
      const overall = calculateHistoricalOverall({
        sector,
        appearances: playerAppearances,
        starts: playerStarts,
        goals: playerGoals,
        bestStage: stages.get(key) ?? 0,
        pedigree: teamPedigree[row.team_name] ?? 1,
        noise: stableNoise(row.player_id)
      });

      return {
        id: `${year}-${row.player_id}`,
        personId: row.player_id,
        name,
        teamId: row.team_id,
        team: teamNamesPt[row.team_name] ?? row.team_name,
        year,
        sector,
        positions: inferPositions(name, sector, shirtNumber, row.player_id),
        overall,
        goals: playerGoals,
        appearances: playerAppearances,
        shirtNumber
      };
    });
};

export const teamColor = (team: string) => {
  const colors = ["#1e6b47", "#b5262b", "#1e4d8c", "#c89322", "#763b72", "#246875"];
  return colors[stableNoise(team) % colors.length];
};
