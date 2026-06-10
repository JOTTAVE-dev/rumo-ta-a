import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Dices,
  Languages,
  RotateCcw,
  Shield,
  Sparkles,
  Sun,
  Trophy
} from "lucide-react";
import { loadHistoricalPlayers } from "./data";
import {
  calculateMetrics,
  compatibleSlots,
  drawCombination,
  simulateCampaign
} from "./engine";
import { formations, getFormation, getStyledFormationSlots } from "./formations";
import type {
  DraftPick,
  GameMode,
  GameState,
  HistoricalPlayer,
  Style
} from "./types";

const STORAGE_KEY = "rumo-ao-titulo:v1";

const initialState = (): GameState => ({
  version: 3,
  phase: "home",
  formationId: "4-3-3",
  style: "Equilibrado",
  mode: "Clássico",
  picks: [],
  draw: null,
  rerolls: 3,
  seed: Math.floor(Math.random() * 2_000_000_000),
  campaign: null
});

const readState = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return initialState();
    const parsed = JSON.parse(saved) as GameState;
    return parsed.version === 3 ? parsed : initialState();
  } catch {
    return initialState();
  }
};

const positionLabel: Record<string, string> = {
  GK: "GOL",
  DEF: "DEF",
  MID: "MEI",
  FWD: "ATA"
};

const portraitCache = new Map<string, string | null>();

interface WikidataSearchResponse {
  search?: Array<{
    id: string;
    description?: string;
  }>;
}

interface WikidataEntityResponse {
  entities?: Record<string, {
    claims?: {
      P18?: Array<{
        mainsnak?: {
          datavalue?: {
            value?: string;
          };
        };
      }>;
      P569?: Array<{
        mainsnak?: {
          datavalue?: {
            value?: {
              time?: string;
            };
          };
        };
      }>;
    };
  }>;
}

const footballDescription = /(football|futebol|soccer|calciatore|footballeur|fußball)/i;

const findWikidataPortrait = async (player: HistoricalPlayer, language: "pt" | "en") => {
  const searchParams = new URLSearchParams({
    action: "wbsearchentities",
    search: player.name,
    language,
    uselang: language,
    limit: "8",
    format: "json",
    origin: "*"
  });
  const searchResponse = await fetch(`https://www.wikidata.org/w/api.php?${searchParams}`);
  if (!searchResponse.ok) return null;
  const searchData = await searchResponse.json() as WikidataSearchResponse;
  const candidates = searchData.search?.filter((item) =>
    footballDescription.test(item.description ?? "")
  ) ?? [];
  if (!candidates.length) return null;

  const entityParams = new URLSearchParams({
    action: "wbgetentities",
    ids: candidates.map((candidate) => candidate.id).join("|"),
    props: "claims",
    format: "json",
    origin: "*"
  });
  const entityResponse = await fetch(`https://www.wikidata.org/w/api.php?${entityParams}`);
  if (!entityResponse.ok) return null;
  const entityData = await entityResponse.json() as WikidataEntityResponse;
  const portrait = candidates
    .map((candidate) => {
      const claims = entityData.entities?.[candidate.id]?.claims;
      const filename = claims?.P18?.[0]?.mainsnak?.datavalue?.value;
      const birthTime = claims?.P569?.[0]?.mainsnak?.datavalue?.value?.time;
      const birthYear = birthTime ? Number(birthTime.slice(1, 5)) : undefined;
      return { filename, birthYear };
    })
    .find(({ filename, birthYear }) =>
      filename && (!birthYear || (player.year - birthYear >= 16 && player.year - birthYear <= 45))
    );

  return portrait?.filename
    ? `https://commons.wikimedia.org/wiki/Special:Redirect/file/${encodeURIComponent(portrait.filename)}?width=240`
    : null;
};

function PlayerPortrait({ player }: { player: HistoricalPlayer }) {
  const [source, setSource] = useState<string | null | undefined>(
    portraitCache.get(player.personId)
  );
  const initials = player.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("");

  useEffect(() => {
    let active = true;
    const cached = portraitCache.get(player.personId);
    if (cached !== undefined) {
      setSource(cached);
      return () => { active = false; };
    }

    findWikidataPortrait(player, "pt")
      .then((image) => image ?? findWikidataPortrait(player, "en"))
      .then((image) => {
        portraitCache.set(player.personId, image);
        if (active) setSource(image);
      })
      .catch(() => {
        portraitCache.set(player.personId, null);
        if (active) setSource(null);
      });

    return () => { active = false; };
  }, [player.personId, player.name, player.team]);

  return (
    <span
      className={`player-portrait ${source === undefined ? "is-loading" : ""}`}
      aria-hidden="true"
    >
      {source ? (
        <img src={source} alt="" onError={() => setSource(null)} />
      ) : (
        <span className="profile-fallback">
          <i />
          <b>{initials}</b>
        </span>
      )}
    </span>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand ${compact ? "brand--compact" : ""}`}>
      <div className="brand-score"><span>8</span><i>×</i><span>0</span></div>
      <div>
        <strong>RUMO À</strong>
        <b>TAÇA</b>
      </div>
    </div>
  );
}

function Landing({ onPlay }: { onPlay: () => void }) {
  const preview = [
    ["PE", 22, 20], ["CA", 50, 13], ["PD", 78, 20],
    ["ME", 23, 47], ["VOL", 50, 55], ["MD", 77, 47],
    ["LE", 14, 75], ["ZAG", 39, 69], ["ZAG", 61, 69], ["LD", 86, 75],
    ["GOL", 50, 91]
  ] as const;
  return (
    <main className="landing">
      <nav className="landing-nav">
        <Brand compact />
        <span className="edition-tag">EDIÇÃO HISTÓRICA · 1950–2022</span>
      </nav>
      <section className="hero">
        <div className="hero-copy">
          <div className="hero-signature">
            <div className="hero-score" aria-label="Oito a zero"><span>8</span><i>×</i><span>0</span></div>
            <p className="eyebrow">8 JOGOS.<br />UM DESTINO.</p>
          </div>
          <h1>Rumo à <em>Taça</em></h1>
          <p className="hero-text">Monte uma seleção histórica usando jogadores de diferentes Copas do Mundo e vença as 8 partidas necessárias para levantar a taça.</p>
          <button className="button button--primary button--large" onClick={onPlay}>
            COMEÇAR CAMPANHA <ChevronRight size={20} />
          </button>
          <p className="microcopy"><Sparkles size={14} /> Monte sua seleção dos sonhos. Vença 8 jogos. Conquiste o mundo.</p>
        </div>
        <div className="hero-board">
          <div className="poster-year">EST. 1950</div>
          <div className="mini-pitch">
            <div className="pitch-circle" />
            {preview.map(([label, x, y], index) => (
              <div className="preview-player" style={{ left: `${x}%`, top: `${y}%` }} key={`${label}-${index}`}>
                <span>{label}</span>
              </div>
            ))}
          </div>
          <div className="board-caption"><span>XI HISTÓRICO</span><strong>O SEU TIME. A SUA HISTÓRIA.</strong></div>
        </div>
      </section>
      <section className="steps">
        {[
          ["01", "ROLE", "Sorteie uma seleção e uma Copa.", Dices],
          ["02", "MONTE", "Escolha um jogador daquele elenco.", Shield],
          ["03", "VENÇA", "Supere 8 partidas e conquiste a taça.", Trophy]
        ].map(([number, title, text, Icon]) => (
          <article className="step" key={String(number)}>
            <span className="step-number">{number as string}</span>
            <Icon size={27} />
            <div><strong>{title as string}</strong><p>{text as string}</p></div>
          </article>
        ))}
      </section>
      <footer>Uma experiência independente inspirada na história do futebol mundial.</footer>
    </main>
  );
}

function Pitch({
  formationId,
  style,
  picks,
  highlightedSlotIds = [],
  onSlotClick
}: {
  formationId: string;
  style: Style;
  picks: DraftPick[];
  highlightedSlotIds?: string[];
  onSlotClick?: (slotId: string) => void;
}) {
  const slots = getStyledFormationSlots(formationId, style);
  return (
    <div className={`pitch pitch--${style.toLowerCase()}`} aria-label={`${formationId} ${style}`}>
      <div className="pitch-mark pitch-mark--half" />
      <div className="pitch-mark pitch-mark--circle" />
      <div className="pitch-mark pitch-mark--box top" />
      <div className="pitch-mark pitch-mark--box bottom" />
      {slots.map((slot) => {
        const pick = picks.find((item) => item.slotId === slot.id);
        const highlighted = highlightedSlotIds.includes(slot.id);
        return (
          <button
            type="button"
            className={`pitch-slot ${pick ? "filled" : ""} ${highlighted ? "highlighted" : ""}`}
            style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
            onClick={() => highlighted && onSlotClick?.(slot.id)}
            disabled={!highlighted}
            aria-label={highlighted ? `Escalar nesta posição: ${slot.label}` : slot.label}
            key={slot.id}
          >
            {pick && <PlayerPortrait player={pick.player} />}
            <span className="pitch-player-name">{pick ? pick.player.name.split(" ").at(-1) : slot.label}</span>
            {pick && <small>{pick.player.overall}</small>}
            {pick && <em>{slot.label}</em>}
          </button>
        );
      })}
    </div>
  );
}

function MetricBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="metric">
      <div><span>{label}</span><strong>{value || "—"}</strong></div>
      <div className="metric-track"><i style={{ width: `${value}%` }} /></div>
    </div>
  );
}

function Draft({
  state,
  players,
  onChange,
  onHome
}: {
  state: GameState;
  players: HistoricalPlayer[];
  onChange: (state: GameState) => void;
  onHome: () => void;
}) {
  const [pending, setPending] = useState<HistoricalPlayer | null>(null);
  const [drawAnimation, setDrawAnimation] = useState<"idle" | "confirmed" | "rolling">("idle");
  const [confirmedPlayer, setConfirmedPlayer] = useState("");
  const timers = useRef<number[]>([]);
  const fieldSection = useRef<HTMLElement | null>(null);
  const formation = getFormation(state.formationId);
  const metrics = calculateMetrics(state.picks, state.style);
  const pendingSlots = pending
    ? compatibleSlots(pending, state.formationId, state.picks).map((slot) => slot.id)
    : [];
  const currentPlayers = useMemo(() => {
    if (!state.draw) return [];
    const chosen = new Set(state.picks.map((pick) => pick.player.personId));
    const sectorOrder = { GK: 0, DEF: 1, MID: 2, FWD: 3 };
    return players
      .filter(
        (player) =>
          player.teamId === state.draw?.teamId &&
          player.year === state.draw.year &&
          !chosen.has(player.personId) &&
          compatibleSlots(player, state.formationId, state.picks).length > 0
      )
      .sort(
        (a, b) =>
          sectorOrder[a.sector] - sectorOrder[b.sector] ||
          (a.shirtNumber || 99) - (b.shirtNumber || 99) ||
          a.name.localeCompare(b.name, "pt-BR")
      );
  }, [players, state.draw, state.picks, state.formationId]);

  const setSettings = (patch: Partial<GameState>) => onChange({ ...state, ...patch });
  useEffect(() => () => timers.current.forEach(window.clearTimeout), []);
  useEffect(() => {
    if (pending && window.matchMedia("(max-width: 760px)").matches) {
      fieldSection.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [pending]);

  const roll = (keep?: "team" | "year") => {
    if (drawAnimation !== "idle") return;
    const nextSeed = state.seed + 7919;
    const keepValue =
      keep === "team" && state.draw ? { teamId: state.draw.teamId } :
      keep === "year" && state.draw ? { year: state.draw.year } : undefined;
    setDrawAnimation("rolling");
    timers.current.push(window.setTimeout(() => {
      const draw = drawCombination(players, state.formationId, state.picks, nextSeed, keepValue);
      onChange({ ...state, draw, seed: nextSeed, rerolls: keep ? state.rerolls - 1 : state.rerolls });
      setDrawAnimation("idle");
    }, 1250));
  };
  const choosePlayer = (player: HistoricalPlayer) => {
    if (drawAnimation !== "idle") return;
    setPending(player);
  };
  const commitPick = (player: HistoricalPlayer, slotId: string) => {
    const picks = [...state.picks, { player, slotId }];
    const nextSeed = state.seed + 104729;
    onChange({ ...state, picks });
    setPending(null);
    setConfirmedPlayer(player.name);
    setDrawAnimation("confirmed");
    if (picks.length === 11) {
      timers.current.push(window.setTimeout(() => {
        onChange({ ...state, picks, draw: null, seed: nextSeed });
        setDrawAnimation("idle");
      }, 900));
      return;
    }
    timers.current.push(window.setTimeout(() => setDrawAnimation("rolling"), 800));
    timers.current.push(window.setTimeout(() => {
      const draw = drawCombination(players, state.formationId, picks, nextSeed);
      onChange({ ...state, picks, draw, seed: nextSeed });
      setDrawAnimation("idle");
      setConfirmedPlayer("");
    }, 2100));
  };
  const startCup = () => {
    const campaign = simulateCampaign(state.picks, state.style, state.seed + 17);
    onChange({ ...state, campaign, phase: "tournament" });
  };

  return (
    <main className="game-shell">
      <header className="game-header">
        <div className="game-header-brand">
          <button className="icon-button" onClick={onHome} aria-label="Voltar"><ArrowLeft /></button>
          <Brand compact />
          <small>MONTE · DISPUTE · CONQUISTE</small>
        </div>
        <div className="header-tactics">
          <strong>{state.formationId}</strong><i>·</i><strong>{state.style.toUpperCase()}</strong><i>·</i><strong>{state.mode.toUpperCase()}</strong>
        </div>
        <div className="header-tools">
          <button aria-label="Tema claro" title="Tema claro"><Sun size={16} /></button>
          <button aria-label="Idioma português" title="Português"><Languages size={16} /><span>PT</span></button>
        </div>
      </header>
      <div className="draft-layout">
        <aside className={`panel settings-panel ${state.draw ? "roster-panel" : ""} ${drawAnimation !== "idle" ? "is-drawing" : ""}`}>
          {!state.draw ? (
            <>
              <div className="panel-title"><span>01</span><h2>PRANCHETA</h2></div>
              <label>FORMAÇÃO</label>
              <select value={state.formationId} disabled={state.picks.length > 0} onChange={(event) => setSettings({ formationId: event.target.value })}>
                {formations.map((item) => <option key={item.id}>{item.id}</option>)}
              </select>
              <label>ESTILO</label>
              <div className="segmented">
                {(["Defensivo", "Equilibrado", "Ofensivo"] as Style[]).map((style) => (
                  <button className={state.style === style ? "active" : ""} onClick={() => setSettings({ style })} key={style}>{style.slice(0, 3).toUpperCase()}</button>
                ))}
              </div>
              <label>MODO</label>
              <div className="mode-cards">
                {(["Clássico", "Almanaque"] as GameMode[]).map((mode) => (
                  <button className={state.mode === mode ? "active" : ""} onClick={() => setSettings({ mode })} key={mode}>
                    {mode === "Clássico" ? <Trophy size={18} /> : <BookOpen size={18} />}
                    <span><strong>{mode}</strong><small>{mode === "Clássico" ? "Overalls visíveis" : "Notas ocultas"}</small></span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="panel-title"><span>01</span><h2>ELENCO DISPONÍVEL</h2></div>
              <div className="roster-heading">
                <strong>{currentPlayers[0]?.team}</strong>
                <span>COPA {state.draw.year}</span>
                <small>{currentPlayers.length} jogadores compatíveis</small>
              </div>
              <div className="roster-list">
                {currentPlayers.map((player) => (
                  <button className="player-card" disabled={drawAnimation !== "idle"} onClick={() => choosePlayer(player)} key={player.id}>
                    <span className="shirt-number">{state.mode === "Clássico" && player.shirtNumber ? `#${player.shirtNumber}` : ""}</span>
                    <strong>{player.name}</strong>
                    <span className="player-position">{player.positions.join("/") || positionLabel[player.sector]}</span>
                    {state.mode === "Clássico" ? <b>{player.overall}</b> : <b className="hidden-rating">—</b>}
                  </button>
                ))}
              </div>
              <div className="reroll-box">
                <span>RE-SORTEIOS</span>
                <strong>{state.rerolls}</strong>
                <p>Não curtiu? Troque a seleção ou a edição.</p>
                <div>
                  <button disabled={state.rerolls === 0 || drawAnimation !== "idle"} onClick={() => roll("year")}><RotateCcw size={14} /> Outra seleção</button>
                  <button disabled={state.rerolls === 0 || drawAnimation !== "idle"} onClick={() => roll("team")}><RotateCcw size={14} /> Outra Copa</button>
                </div>
              </div>
            </>
          )}
        </aside>

        <section className="center-column" ref={fieldSection}>
          <div className="draw-card">
            {drawAnimation === "confirmed" ? (
              <div className="pick-confirmed">
                <span>ESCOLHA CONFIRMADA</span>
                <strong>{confirmedPlayer}</strong>
                <small>Preparando o próximo sorteio...</small>
              </div>
            ) : drawAnimation === "rolling" ? (
              <div className="draw-roulette">
                <Dices size={28} />
                <div className="roulette-window">
                  <div>
                    <strong>BRASIL · 1970</strong>
                    <strong>FRANÇA · 1998</strong>
                    <strong>ARGENTINA · 2022</strong>
                    <strong>ALEMANHA · 2014</strong>
                    <strong>ITÁLIA · 1982</strong>
                    <strong>URUGUAI · 1950</strong>
                  </div>
                </div>
                <span>SORTEANDO...</span>
              </div>
            ) : pending ? (
              <div className="position-hint">
                <div><strong>ESCOLHA A POSIÇÃO</strong><span>As vagas compatíveis com {pending.name} estão destacadas no campo.</span></div>
                <button onClick={() => setPending(null)}>CANCELAR</button>
              </div>
            ) : !state.draw ? (
              state.picks.length === 11 ? (
                <div className="draw-ready"><Trophy /><div><strong>SELEÇÃO COMPLETA</strong><span>Seu Mundial está pronto para começar.</span></div></div>
              ) : (
                <div className="initial-roll">
                  <div><Dices size={34} /><span>SEU DESTINO ESTÁ NO DADO</span></div>
                  <button className="button button--primary" disabled={drawAnimation !== "idle"} onClick={() => roll()}>ROLAR AGORA</button>
                </div>
              )
            ) : (
              <div className="draw-result">
                <div className="draw-identity">
                  <span className="flag-monogram">{currentPlayers[0]?.team.slice(0, 2).toUpperCase()}</span>
                  <div><small>SELEÇÃO SORTEADA</small><strong>{currentPlayers[0]?.team}</strong></div>
                  <i />
                  <div><small>EDIÇÃO</small><strong>{state.draw.year}</strong></div>
                </div>
                <span className="choose-hint">ESCOLHA UM CRAQUE DESTE ELENCO</span>
              </div>
            )}
          </div>
          <Pitch
            formationId={state.formationId}
            style={state.style}
            picks={state.picks}
            highlightedSlotIds={pendingSlots}
            onSlotClick={(slotId) => pending && commitPick(pending, slotId)}
          />
          {state.picks.length === 11 && (
            <button className="button button--gold cup-button" onClick={startCup}>DISPUTAR COPA <Trophy size={19} /></button>
          )}
        </section>

        <aside className="panel squad-panel">
          <div className="panel-title"><span>02</span><h2>BOX SCORE</h2></div>
          <div className="big-count"><strong>{state.picks.length}</strong><span>/11</span></div>
          <div className="squad-list">
            {formation.slots.map((slot) => {
              const pick = state.picks.find((item) => item.slotId === slot.id);
              return <div className={pick ? "filled" : ""} key={slot.id}><b>{slot.label}</b><span>{pick?.player.name ?? "Aguardando escolha"}</span>{pick && state.mode === "Clássico" && <strong>{pick.player.overall}</strong>}</div>;
            })}
          </div>
          <div className="metrics">
            <MetricBar label="ATAQUE" value={metrics.attack} />
            <MetricBar label="DEFESA" value={metrics.defense} />
            <MetricBar label="OVERALL GERAL" value={metrics.overall} />
          </div>
        </aside>
      </div>
    </main>
  );
}

function Tournament({ state, onChange }: { state: GameState; onChange: (state: GameState) => void }) {
  const [visible, setVisible] = useState(1);
  const [minute, setMinute] = useState(0);
  const [speed, setSpeed] = useState<"normal" | "fast" | "turbo">("normal");
  const [paused, setPaused] = useState(true);
  const [started, setStarted] = useState(false);
  const [goalCelebration, setGoalCelebration] = useState("");
  const previousOurGoals = useRef(0);
  const celebrationTimer = useRef<number | null>(null);
  const campaign = state.campaign!;
  const current = campaign.matches[visible - 1];
  const finished = visible >= campaign.matches.length;
  const matchEnded = minute >= 90;
  const speedMs = { normal: 167, fast: 111, turbo: 56 }[speed];
  const visibleEvents = current.events.filter((event) => event.minute <= minute);
  const visibleGoals = visibleEvents.filter((event) => event.type === "goal");
  const liveOurGoals = visibleEvents.filter((event) => event.type === "goal" && event.side === "ours").length;
  const liveTheirGoals = visibleEvents.filter((event) => event.type === "goal" && event.side === "theirs").length;
  const stageTrack = [
    "Grupos 1", "Grupos 2", "Grupos 3", "16 avos",
    "Oitavas", "Quartas", "Semifinal", "Final"
  ];
  useEffect(() => {
    if (!started || paused || matchEnded) return;
    const interval = window.setInterval(
      () => setMinute((currentMinute) => Math.min(90, currentMinute + 1)),
      speedMs
    );
    return () => window.clearInterval(interval);
  }, [started, paused, matchEnded, speedMs, visible]);

  useEffect(() => {
    setMinute(0);
    setPaused(true);
    setStarted(false);
    setGoalCelebration("");
    previousOurGoals.current = 0;
  }, [visible]);

  useEffect(() => () => {
    if (celebrationTimer.current) window.clearTimeout(celebrationTimer.current);
    window.speechSynthesis?.cancel();
  }, []);

  const playGoalSound = () => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const shout = new SpeechSynthesisUtterance("Gooooooooool!");
    shout.lang = "pt-BR";
    shout.rate = 0.72;
    shout.pitch = 0.72;
    shout.volume = 1;
    window.speechSynthesis.speak(shout);
  };

  useEffect(() => {
    if (liveOurGoals <= previousOurGoals.current) return;
    previousOurGoals.current = liveOurGoals;
    setGoalCelebration("GOOOL!");
    playGoalSound();
    if (celebrationTimer.current) window.clearTimeout(celebrationTimer.current);
    celebrationTimer.current = window.setTimeout(() => setGoalCelebration(""), 1100);
  }, [liveOurGoals, visibleEvents]);

  const next = () => {
    if (!matchEnded) return;
    if (finished) onChange({ ...state, phase: "summary" });
    else setVisible((value) => value + 1);
  };
  return (
    <main className="tournament-page">
      {goalCelebration && (
        <div className="goal-celebration" role="status" aria-live="assertive">
          <div className="goal-confetti" aria-hidden="true">
            {Array.from({ length: 18 }, (_, index) => <i key={index} />)}
          </div>
          <strong>{goalCelebration}</strong>
        </div>
      )}
      <div className="campaign-shell">
        <header className="campaign-head">
          <div>
            <p>A CAMPANHA · JOGO {visible} DE {campaign.matches.length}</p>
            <h1>A Campanha</h1>
          </div>
          <div className="campaign-controls">
            <button className={started && !paused ? "active" : ""} onClick={() => { if (started) setPaused(false); }}>Jogo a jogo</button>
            <button className={started && paused ? "active" : ""} disabled={!started} onClick={() => setPaused((value) => !value)}>{paused ? "Retomar" : "Pausar"}</button>
            <select value={speed} onChange={(event) => setSpeed(event.target.value as typeof speed)} aria-label="Velocidade da partida">
              <option value="normal">Normal · 15s</option>
              <option value="fast">Rápida · 10s</option>
              <option value="turbo">Ultra · 5s</option>
            </select>
            <button className="theme-pill">CLARO</button>
          </div>
        </header>

        <section className="campaign-match">
          <div className="campaign-match-head">
            <span>{current.stage.includes("grupos") ? "GRUPOS" : current.stage.toUpperCase()}</span>
            <i>VS</i>
            <strong>SEU TIME × {current.opponent} {current.opponentYear}</strong>
            <b>{matchEnded ? current.ourGoals : liveOurGoals}<em>–</em>{matchEnded ? current.theirGoals : liveTheirGoals}</b>
            <div className={`live-minute ${matchEnded ? "ended" : ""}`}>
              {matchEnded ? "FIM" : !started ? "AGUARDANDO" : paused ? `${minute}' PAUSA` : `${minute}'`}
            </div>
          </div>
          <div className="campaign-goals">
            {visibleGoals.length ? visibleGoals.map((event, index) => (
              <div className={`campaign-goal campaign-goal--${event.side}`} key={`${event.minute}-${index}`}>
                <b>{event.minute}'</b>
                <i aria-hidden="true">{event.side === "ours" ? "⚽" : "×"}</i>
                <span>{event.text.replace(". GOL!", "").replace(/\.$/, "")}</span>
              </div>
            )) : (
              <p>{!started ? "Clique em começar jogo para a bola rolar." : minute < 5 ? "A bola começou a rolar." : "Nenhum gol até o momento."}</p>
            )}
            {matchEnded && current.penalties && <p className="campaign-penalties">{current.penalties}</p>}
          </div>
        </section>

        <button
          className="campaign-next"
          disabled={started && !matchEnded}
          onClick={() => {
            if (!started) {
              setStarted(true);
              setPaused(false);
            } else {
              next();
            }
          }}
        >
          {!started ? "COMEÇAR JOGO" : matchEnded ? (finished ? "VER RESULTADO FINAL" : "PRÓXIMO JOGO") : `JOGO EM ANDAMENTO · ${minute}'`}
          <ChevronRight size={21} />
        </button>

        <section className="campaign-mini-track">
          {stageTrack.map((stage, index) => {
            const match = campaign.matches[index];
            return (
              <div className={index === visible - 1 ? "current" : index < visible - 1 ? "done" : ""} key={stage}>
                <span>{index + 1}</span>
                <strong>{stage}</strong>
                {index < visible - 1 && match && <small>{match.ourGoals}–{match.theirGoals}</small>}
              </div>
            );
          })}
        </section>

        {visible >= 3 && campaign.groupTable && (
          <section className="group-table">
            <h2>{campaign.groupTable.name}</h2>
            {campaign.groupTable.rows.map((row, index) => <div className={row.team === "Seu time" ? "ours" : ""} key={row.team}><b>{index + 1}</b><strong>{row.team}</strong><span>{row.points} PTS</span><small>{row.goalsFor - row.goalsAgainst >= 0 ? "+" : ""}{row.goalsFor - row.goalsAgainst} SG</small></div>)}
          </section>
        )}
      </div>
    </main>
  );
}

function Summary({ state, onRestart, onHome }: { state: GameState; onRestart: () => void; onHome: () => void }) {
  const campaign = state.campaign!;
  const champion = campaign.result === "Campeão Mundial";
  const metrics = calculateMetrics(state.picks, state.style);
  return (
    <main className="summary-page">
      <div className="summary-banner">
        <Brand compact />
        <div className={`result-emblem ${champion ? "champion" : ""}`}><Trophy size={42} /></div>
        <p className="eyebrow">{champion ? "TAÇA CONQUISTADA" : "RESULTADO FINAL"}</p>
        <h1>{champion ? "8 VITÓRIAS · 0 DERROTAS" : campaign.result.toUpperCase()}</h1>
        <p>{champion ? "Onze lendas, oito vitórias e um lugar eterno na história. 8 × 0." : "A campanha termina aqui. A próxima seleção pode ir ainda mais longe."}</p>
      </div>
      <div className="summary-grid">
        <section className="summary-card lineup-summary">
          <h2>ESCALAÇÃO FINAL</h2>
          <div className="summary-meta"><span>{state.formationId}</span><span>{state.style}</span><span>{state.mode}</span><span>OVR {metrics.overall}</span></div>
          <Pitch formationId={state.formationId} style={state.style} picks={state.picks} />
        </section>
        <section className="summary-card stats-summary">
          <h2>A CAMPANHA</h2>
          <div className="stat-row"><div><strong>{campaign.matches.length}</strong><span>JOGOS</span></div><div><strong>{campaign.goalsFor}</strong><span>GOLS PRÓ</span></div><div><strong>{campaign.goalsAgainst}</strong><span>GOLS CONTRA</span></div></div>
          <div className="honors">
            <p><span>ARTILHEIRO</span><strong>{campaign.topScorer}</strong></p>
            <p><span>ASSISTÊNCIAS</span><strong>{campaign.topAssist}</strong></p>
            <p><span>MELHOR JOGADOR</span><strong>{campaign.bestPlayer}</strong></p>
            <p><span>MVP DA COPA</span><strong>{campaign.mvp}</strong></p>
          </div>
          <div className="match-list">{campaign.matches.map((match) => <div key={match.stage}><span>{match.stage}</span><strong>{match.ourGoals} × {match.theirGoals}</strong><small>{match.opponent} {match.opponentYear}</small></div>)}</div>
        </section>
      </div>
      <div className="summary-actions"><button className="button button--primary" onClick={onRestart}><RotateCcw size={17} /> NOVA CAMPANHA</button><button className="button button--ghost" onClick={onHome}>VOLTAR AO INÍCIO</button></div>
    </main>
  );
}

export default function App() {
  const [state, setState] = useState<GameState>(readState);
  const [players, setPlayers] = useState<HistoricalPlayer[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    loadHistoricalPlayers().then(setPlayers).catch(() => setError("Não foi possível carregar o almanaque histórico."));
  }, []);
  useEffect(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(state)), [state]);

  const restart = () => setState({ ...initialState(), phase: "draft" });
  const home = () => setState((current) => ({ ...current, phase: "home" }));

  if (error) return <div className="loading-screen"><Brand /><p>{error}</p></div>;
  if (!players.length) return <div className="loading-screen"><Brand /><span className="loader" /><p>Folheando o almanaque...</p></div>;
  if (state.phase === "home") return <Landing onPlay={restart} />;
  if (state.phase === "draft") return <Draft state={state} players={players} onChange={setState} onHome={home} />;
  if (state.phase === "tournament" && state.campaign) return <Tournament state={state} onChange={setState} />;
  if (state.phase === "summary" && state.campaign) return <Summary state={state} onRestart={restart} onHome={home} />;
  return <Landing onPlay={restart} />;
}
