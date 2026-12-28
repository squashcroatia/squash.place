import React, {
  Fragment as ReactFragment,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import { movementStatus, orientMatch } from "./profileStats";
import {beginSession, forgetSession, remaining, watchSession} from "./session";
import {db,all,authKey} from "./database";
import type {Contact, Player, Month, Entry, Match} from "./models";
import {adminTranslations} from "./translations";
import {adminStandings} from "./standings";
import {season as activeSeason, compareRows} from "../scoring.js";
import { hub, production } from "../domains.js";
import en from "./en.json";
import { ScoreForm } from "./ScoreForm";
const rosterLimit = 10;
const seasonAliases = new Set([
  activeSeason,
  "2026/27",
  "DEMO 2026/27",
  "DEMO 2026/2027",
]);
const seasonLabel = (season: string) =>
  seasonAliases.has(season) ? activeSeason : season;

function App() {
  const [showPassword, setShowPassword] = useState(false);
  const [confirmed, confirmLive] = useState(production);
  const [exporting, setExporting] = useState(false);
  const [lang, setLang] = useState(() =>
    localStorage.getItem("liga-language") === "en" ? "en" : "hr",
  );
  const tr = (label: string) =>
    lang === "en"
      ? ((en as Record<string, string>)[label] ??
        adminTranslations[label] ??
        label)
      : label;
  const leagueLabel = (league: number) =>
    lang === "en" ? "League " + league : league + ". liga";
  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem("liga-language", lang);
  }, [lang]);
  const [players, P] = useState<Player[]>([]),
    [months, M] = useState<Month[]>([]),
    [entries, E] = useState<Entry[]>([]),
    [matches, G] = useState<Match[]>([]);
  const [selected, S] = useState(0),
    [tab, T] = useState("Rezultati"),
    [admin, A] = useState(false),
    [message, B] = useState(""),
    [busy, U] = useState(true);
  const [resultPeriod, setResultPeriod] = useState("all");
  const [resultLeague, setResultLeague] = useState("all");
  const [resultPlayer, setResultPlayer] = useState("all");
  const [resultToEdit, setResultToEdit] = useState<Match | null>(null);
  const [scoreA, setScoreA] = useState("");
  const [scoreB, setScoreB] = useState("");
  useEffect(() => {
    setScoreA("");
    setScoreB("");
  }, [selected]);
  useEffect(() => {
    if (resultToEdit?.month_id === selected) {
      setScoreA(String(resultToEdit.a));
      setScoreB(String(resultToEdit.b));
      setResultToEdit(null);
      document
        .getElementById("match-entry")
        ?.scrollIntoView({ block: "start" });
    }
  }, [resultToEdit, selected]);
  const [addingPlayer, setAddingPlayer] = useState(false);
  const [editingContact, setEditingContact] = useState<number | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [adminView, setAdminView] = useState("results");
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(20);
  useEffect(() => setVisibleCount(20), [resultPeriod, resultLeague, resultPlayer, adminView]);
  const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d").trim();
  const search = normalize(query);
  const directory = players.filter(p => normalize(p.name).includes(search))
    .sort((a,b) => a.name.localeCompare(b.name, lang));

  const loadVersion = useRef(0);
  const expiring = useRef(false);
  function expire() {
    if (expiring.current) return;
    expiring.current = true;
    loadVersion.current++;
    A(false);
    setSignedIn(false);
    setContacts([]);
    document.body.hidden = true;
    const reset = () => {
      forgetSession();
      sessionStorage.removeItem(authKey);
      sessionStorage.removeItem(authKey + "-user");
      window.location.replace(window.location.pathname);
    };
    // Lock the page even if the network is down during sign-out.
    const fallback = window.setTimeout(reset, 2500);
    const finish = () => { window.clearTimeout(fallback); reset(); };
    void db.auth.signOut({scope:"local"}).then(finish, finish);
  }
  useEffect(() => {
    if (signedIn) return watchSession(expire);
  }, [signedIn]);
  async function load(background = false) {
    const version = ++loadVersion.current;
    if (!background) U(true);
    try {
      const {
        data: { session },
      } = await db.auth.getSession();
      if (version !== loadVersion.current) return;
      if (session && !remaining()) return expire();
      setSignedIn(Boolean(session));
      if (!session) {
        A(false);
        confirmLive(production);
        return;
      }
      const role = await db.rpc("is_admin");
      if (role.error) throw role.error;
      if (version !== loadVersion.current) return;
      if (role.data !== true) {
        A(false);
        return;
      }
      const [p, m, e, g] = await Promise.all([
        all<Player>("players", "id"),
        all<Month>("months", "month", "id"),
        all<Entry>("entries", "month_id", "player_id"),
        all<Match>("matches", "id"),
      ]);
      const nextContacts = await all<Contact>("player_contacts", "player_id");
      if (version !== loadVersion.current) return;
      A(true);
      setContacts(nextContacts);
      const activeMonths = m
        .filter((row) => seasonAliases.has(row.season))
        .map((row) => ({ ...row, season: activeSeason }));
      const activeMonthIds = new Set(activeMonths.map((row) => row.id));
      P(p);
      M(activeMonths);
      E(e.filter((row) => activeMonthIds.has(row.month_id)));
      G(g.filter((row) => activeMonthIds.has(row.month_id)));
      S((old) => (activeMonthIds.has(old) ? old : (activeMonths[0]?.id ?? 0)));
    } catch (error) {
      if (version === loadVersion.current) {
        A(false);
        B((error as Error).message);
      }
    } finally {
      if (version === loadVersion.current) U(false);
    }
  }
  useEffect(() => {
    void load();
    const sub = db.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        forgetSession();
        loadVersion.current++;
        A(false);
        setContacts([]);
        P([]);
        M([]);
        G([]);
        E([]);
        setSignedIn(false);
        confirmLive(production);
        setAdminView("results");
        T("Rezultati");
        setQuery("");
        setScoreA("");
        setScoreB("");
        B("");
        U(false);
      } else if (event === "TOKEN_REFRESHED")
        setTimeout(() => void load(true), 0);
    });
    return () => sub.data.subscription.unsubscribe();
  }, []);
  const month = months.find((m) => m.id === selected);
  const periods = [...new Set(months.map((m) => m.month))];
  const eligible = players.filter((p) =>
    entries.some((e) => e.month_id === selected && e.player_id === p.id),
  );
  const name = (id: number) =>
    players.find((p) => p.id === id)?.name ?? "Igrač";
  const list = matches.filter((m) => m.month_id === selected);
  const seasonIds = new Set(
    months
      .filter((m) => m.season === month?.season && m.published)
      .map((m) => m.id),
  );
  const seasonal = tab === "Sezona";
  const {groups,seasonRank} = React.useMemo(() =>
    adminStandings(months.filter(m=>m.season===month?.season && m.published),players,entries,matches),
    [months, month?.season, players, entries, matches]);
  function standings(id: number) {
    return groups.get(id) ?? adminStandings(months.filter(m=>m.id===id),players,entries,matches).groups.get(id) ?? [];
  }
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Zagreb",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const currentMonth = today.slice(0, 7);
  const activity = new Map<number, number>();
  for (const g of matches) {
    if (!seasonIds.has(g.month_id) || !g.sets.length) continue;
    for (const id of [g.a, g.b]) activity.set(id, (activity.get(id) ?? 0) + 1);
  }
  const activityRank = [...activity]
    .map(([id, count]) => ({ id, count }))
    .sort(
      (a, b) => b.count - a.count || name(a.id).localeCompare(name(b.id), "hr"),
    );
  const leagueNumbers = [1, 2, 3, 4, 5];
  const sameMonthLeagues = month
    ? months
        .filter((m) => m.month === month.month && m.season === month.season)
        .sort((a, b) => a.league - b.league)
    : [];
  const lastPublished = sameMonthLeagues.filter((item) => item.published).pop();
  const lowestLeague = sameMonthLeagues[sameMonthLeagues.length - 1];
  const canExtend = Boolean(
    month &&
      !month.season_approved &&
      (month.published
        ? month.id === lastPublished?.id
        : month.id === lowestLeague?.id),
  );
  const freeRosterSlots = Math.max(0, rosterLimit - eligible.length);
  const draftTargets = sameMonthLeagues.filter(
    (m) =>
      m.id !== selected &&
      !m.published &&
      !m.season_approved &&
      (m.id === lowestLeague?.id ||
        entries.filter((e) => e.month_id === m.id).length < rosterLimit),
  );
  const seasonPeriods = month
    ? [
        ...new Set(
          months.filter((m) => m.season === month.season).map((m) => m.month),
        ),
      ]
    : [];
  const canEditRoster = Boolean(
    month && !month.published && !month.season_approved,
  );
  const previousPeriod =
    month &&
    months.find((m) => m.season === month.season && m.month < month.month)
      ?.month;
  const previousLeagues = months.filter(
    (m) => m.season === month?.season && m.month === previousPeriod,
  );
  const assignedThisMonth = new Set(
    entries
      .filter((e) =>
        months.some((m) => m.id === e.month_id && m.month === month?.month),
      )
      .map((e) => e.player_id),
  );
  const nextRoster =
    month &&
    canEditRoster &&
    previousLeagues.length &&
    previousLeagues.every((m) => m.season_approved)
      ? previousLeagues
          .flatMap((source) => {
            const ranked = standings(source.id);
            const played = ranked.filter((p) => p.played > 0);
            return ranked.filter((player) => {
              if (assignedThisMonth.has(player.id)) return false;
              let destination = source.league;
              if (played.length >= 4) {
                if (
                  played.slice(0, 2).includes(player) &&
                  sameMonthLeagues.some((m) => m.league === source.league - 1)
                )
                  destination--;
                if (
                  played.slice(-2).includes(player) &&
                  sameMonthLeagues.some((m) => m.league === source.league + 1)
                )
                  destination++;
              }
              return destination === month.league;
            });
          })
          .filter(
            (player, index, roster) =>
              roster.findIndex((row) => row.id === player.id) === index,
          )
      : [];
  const rank = standings(selected);

  const seasonPositionById = new Map(seasonRank.map(p=>[p.id,p.place]));
  function orderLeagueRows(rows: ReturnType<typeof standings>) {
    return [...rows].sort((a,b) =>
      compareRows(a,b) ||
      (!a.points ? (seasonPositionById.get(a.id) ?? Infinity) -
        (seasonPositionById.get(b.id) ?? Infinity) : 0) ||
      a.name.localeCompare(b.name,"hr"));
  }
  const displayRank = orderLeagueRows(rank);
  const playerLink = (id: number) => (
    <a href={hub + "?igrac=" + id}>{name(id)}</a>
  );
  const resultMonths = new Map(months.map((m) => [m.id, m]));
  const resultRows = matches
    .flatMap((match) => {
      const league = resultMonths.get(match.month_id);
      return match.sets.length && league ? [{ match, league }] : [];
    })
    .sort(
      (a, b) =>
        (b.match.result_entered_at ?? "").localeCompare(
          a.match.result_entered_at ?? "",
        ) || b.match.id - a.match.id,
    );
  const resultPlayers = new Set(
    resultRows.flatMap(({ match }) => [match.a, match.b]),
  );
  const filteredResults = resultRows.filter(
    ({ match, league }) =>
      (resultPeriod === "all" || league.month === resultPeriod) &&
      (resultLeague === "all" || league.league === Number(resultLeague)) &&
      (resultPlayer === "all" ||
        match.a === Number(resultPlayer) ||
        match.b === Number(resultPlayer)),
  );
  const displayedResults = filteredResults.map(({ match, league }) => ({
    match: orientMatch(match, Number(resultPlayer)),
    league,
  }));
  const resultFilters = (
    <div className="period-filters">
      <label className="filter">
        {tr("Razdoblje")}
        <select
          value={resultPeriod}
          onChange={(e) => setResultPeriod(e.target.value)}
        >
          <option value="all">{tr("Sva razdoblja")}</option>
          {periods.map((period) => (
            <option key={period} value={period}>
              {period.slice(5, 7)}/{period.slice(0, 4)}
            </option>
          ))}
        </select>
      </label>
      <label className="filter">
        {tr("Liga")}
        <select
          value={resultLeague}
          onChange={(e) => setResultLeague(e.target.value)}
        >
          <option value="all">{tr("Sve lige")}</option>
          {[...new Set(months.map((m) => m.league))]
            .sort((a, b) => a - b)
            .map((league) => (
              <option key={league} value={league}>
                {leagueLabel(league)}
              </option>
            ))}
        </select>
      </label>
      <label className="filter">
        {tr("Igrač")}
        <select
          value={resultPlayer}
          onChange={(e) => setResultPlayer(e.target.value)}
        >
          <option value="all">{tr("Svi igrači")}</option>
          {players
            .filter((p) => resultPlayers.has(p.id))
            .sort((a, b) => a.name.localeCompare(b.name, lang))
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
        </select>
      </label>
    </div>
  );
  function rankingTable(
    rows: (
      | ReturnType<typeof standings>[number]
      | (typeof seasonRank)[number]
    )[],
    season: boolean,
    league?: Month,
  ) {
    const headers = [
      "#",
      "Igrač",
      "Bodovi",
      "Mečevi",
      "Pobjede",
      "Porazi",
      "Setovi +/−",
      "Poeni +/−",
    ];
    const displayRows =
      !season && league
        ? orderLeagueRows(rows as ReturnType<typeof standings>)
        : rows;
    return displayRows.length ? (
      <div className="table-wrap">
        <p className="table-hint">
          {tr("Pomakni tablicu za sve statistike →")}
        </p>
        <div
          className="scroll"
          tabIndex={0}
          role="region"
          aria-label={tr("Ljestvica")}
        >
          <table>
            <thead>
              <tr>
                {headers.map((label) => (
                  <th key={label}>{tr(label)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {displayRows.map((p, i) => (
                <tr
                  key={p.id}
                  className={
                    !season && league
                      ? movementStatus(i, displayRows, league, months)
                      : undefined
                  }
                >
                  <td>{season ? seasonPositionById.get(p.id) : i + 1}</td>
                  <td>
                    {playerLink(p.id)}
                    {!season && league && (
                      <> ({seasonPositionById.get(p.id)})</>
                    )}
                  </td>
                  <td>
                    <strong>
                      {p.points.toLocaleString(lang, {
                        maximumFractionDigits: 1,
                      })}
                    </strong>
                  </td>
                  <td>{p.played}</td>
                  <td>{p.wins}</td>
                  <td>{p.played - p.wins}</td>
                  <td>
                    {p.sw}:{p.sl}
                  </td>
                  <td>
                    {p.pw}:{p.pl}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    ) : (
      <p>
        {tr(
          season
            ? "Još nema objavljenih završenih mjeseci."
            : "Još nema igrača za ovaj prikaz.",
        )}
      </p>
    );
  }
  async function exportResults() {
    if (!admin || !filteredResults.length || exporting) return;
    setExporting(true);
    B("");
    try {
      const { downloadResults } = await import("./exportResults");
      const suffix =
        (resultPeriod === "all" ? "sva-razdoblja" : resultPeriod.slice(0, 7)) +
        (resultLeague === "all" ? "" : "-liga-" + resultLeague) +
        (resultPlayer === "all" ? "" : "-igrac-" + resultPlayer);
      await downloadResults(
        displayedResults,
        name,
        lang,
        "Liga_Zavrtnica_rezultati_" + suffix + ".xlsx",
      );
    } catch (error) {
      B(
        (lang === "en" ? "Export failed: " : "Izvoz nije uspio: ") +
          (error as Error).message,
      );
    } finally {
      setExporting(false);
    }
  }
  const exportButton = (
    <div className="results-export">
      <button
        type="button"
        disabled={busy || exporting || !filteredResults.length}
        onClick={() => void exportResults()}
      >
        {exporting
          ? lang === "en"
            ? "Exporting…"
            : "Izvozim…"
          : lang === "en"
            ? "Export results (.xlsx)"
            : "Izvezi rezultate (.xlsx)"}
      </button>
      <span>
        {lang === "en"
          ? "Exports the filtered results"
          : "Izvozi rezultate prema odabranim filtrima"}{" "}
        ({filteredResults.length})
      </span>
    </div>
  );
  const rosterCandidates = players
    .filter((p) => !assignedThisMonth.has(p.id))
    .sort((a, b) => a.name.localeCompare(b.name, lang));
  async function action(
    fn: () => PromiseLike<{ error: { message: string } | null }>,
  ) {
    B("");
    U(true);
    try {
      const result = await fn();
      if (result.error) throw result.error;
      await load();
      return true;
    } catch (error) {
      B(
        (error as Error).message === "Invalid login credentials"
          ? tr("Neispravna e-pošta ili lozinka.")
          : (error as Error).message,
      );
      U(false);
      return false;
    }
  }
  function form(fn: (f: FormData) => void) {
    return (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      fn(new FormData(e.currentTarget));
    };
  }
  const field = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
  const selector = (key: string, items: Player[]) => (
    <select
      name={key}
      required
      aria-label={tr(
        key === "a" ? "Prvi igrač" : key === "b" ? "Drugi igrač" : "Igrač",
      )}
    >
      <option value="">{tr("Odaberi igrača")}</option>
      {items.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </select>
  );
  return (
    <>
      {createPortal(<>
        <a href={hub}>{tr("Javni prikaz")}</a>
        <button
          className="language-toggle"
          type="button"
          lang={lang === "hr" ? "en" : "hr"}
          aria-label={
            lang === "hr" ? "Switch to English" : "Prebaci na hrvatski"
          }
          onClick={() => setLang(lang === "hr" ? "en" : "hr")}
        >
          {lang === "hr" ? "English" : "Hrvatski"}
        </button>
        {signedIn && (
          <button
            className="logout"
            disabled={busy}
            onClick={() =>
              void action(() => db.auth.signOut({ scope: "local" }))
            }
          >
            {tr("Odjavi se")}
          </button>
        )}
      </>, document.getElementById("admin-actions")!)}
      <main className={admin ? "workspace" : "access"} data-view={admin && confirmed ? adminView : undefined}>
        <h1>{tr("Administracija lige")}</h1>
        {!production && (
          <p className="live-warning">
            {lang === "hr"
              ? "Testni portal · Promjene se spremaju samo u testnu bazu."
              : "Test site · Changes are saved only to the test database."}
          </p>
        )}
        {message && (
          <p role="alert" className="notice">
            {message}
          </p>
        )}
        {busy && <p role="status">{tr("Učitavanje…")}</p>}
        {!admin && signedIn ? (
          busy ? null : (
            <p role="alert">{tr("Ovaj račun nema administratorska prava.")}</p>
          )
        ) : !admin ? (
          <section className="login-panel">
            <h2>{tr("Prijava administratora")}</h2>
            <form
              method="post"
              onSubmitCapture={() => setShowPassword(false)}
              onSubmit={form(
                (f) =>
                  void action(() =>
                    db.auth.signInWithPassword({
                      email: field(f, "email"),
                      password: String(f.get("password")),
                    }).then(result => {
                      if (result.data.session) beginSession();
                      return result;
                    }),
                  ),
              )}
            >
              <label>{tr("E-pošta")}
              <input
                name="email"
                autoComplete="username"
                type="email"
                aria-label={tr("E-pošta")}
                placeholder={tr("E-pošta")}
                required
              /></label>
              <div>
                <label htmlFor="admin-password">{tr("Lozinka")}</label>
                <div className="password-field">
                  <input
                    id="admin-password"
                    name="password"
                    autoComplete="current-password"
                    type={showPassword ? "text" : "password"}
                    placeholder={tr("Lozinka")}
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                  />
                  <button
                    type="button"
                    aria-controls="admin-password"
                    aria-label={lang === "hr"
                      ? showPassword ? "Sakrij lozinku" : "Prikaži lozinku"
                      : showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword(visible => !visible)}
                  >
                    {lang === "hr" ? showPassword ? "Sakrij" : "Prikaži" : showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>
              <button disabled={busy}>{tr("Prijavi se")}</button>
            </form>
          </section>
        ) : !confirmed ? (
          <section>
            <button onClick={() => confirmLive(true)}>
              {lang === "hr"
                ? "Otvori administraciju testne lige"
                : "Open test league administration"}
            </button>
          </section>
        ) : (
          <>
            {
              <nav className="admin-menu" aria-label={tr("Administracija")}>
                {[
                  ["results", "Unos rezultata", "M4 20h16M5 15l10-10 4 4L9 19H5zM13 7l4 4"],
                  ["players", "Lige i sastavi", "M5 4h14v16H5zM9 9h6M9 14h6"],
                  ["directory", "Svi igrači", "M15 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0M5 20a7 6 0 0 1 14 0"],
                  ["overview", "Pregledi", "M4 20V4m0 16h16M9 15v-4m5 4V6m5 9V9"],
                ].map(([id, label, icon]) => (
                  <button
                    className={adminView === id ? "active" : ""}
                    aria-pressed={adminView === id}
                    key={id}
                    onClick={() => {
                      setAdminView(id);
                      T(id === "results" ? "Rezultati" : "Ljestvica");
                    }}
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"><path d={icon}/></svg>
                    {tr(label)}
                  </button>
                ))}
              </nav>
            }
            {adminView === "directory" && (
              <section className="directory">
                <h2>{tr("Svi igrači")} <span className="count">{directory.length} / {players.length}</span></h2>
                <input type="search" value={query} onChange={e => setQuery(e.target.value)}
                  aria-label={lang === "hr" ? "Pretraži igrače" : "Search players"}
                  placeholder={lang === "hr" ? "Pretraži igrače" : "Search players"} />
                <button
                  type="button"
                  aria-expanded={addingPlayer}
                  aria-controls="add-player-form"
                  onClick={() => setAddingPlayer((open) => !open)}
                >
                  {tr("Dodaj igrača")}
                </button>
                {addingPlayer && (
                  <form
                    id="add-player-form"
                    onSubmit={form(async (f) => {
                      const playerName = field(f, "name");
                      if (!playerName) return;
                      if (
                        await action(() =>
                          db.from("players").insert({ name: playerName }),
                        )
                      )
                        setAddingPlayer(false);
                    })}
                  >
                    <label className="filter">
                      {tr("Ime igrača")}
                      <input
                        name="name"
                        required
                        pattern={".*\\S.*"}
                        autoFocus
                      />
                    </label>
                    <button type="submit" disabled={busy}>
                      {tr("Spremi")}
                    </button>
                  </form>
                )}
                {!directory.length && <p role="status">{lang === "hr" ? "Nema igrača za prikaz." : "No players found."}</p>}
                <div className="scroll directory-list"
                  tabIndex={0}
                  role="region"
                  aria-label={tr("Svi igrači")}
                >
                  <table>
                    <thead>
                      <tr>
                        {[
                          "Igrač",
                          "Trenutna liga",
                          "Telefon",
                          "E-pošta",
                          "Radnje",
                        ].map((label) => (
                          <th scope="col" key={label}>
                            {tr(label)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {directory.map((player) => {
                          const membership = months.find(
                            (m) =>
                              m.month.slice(0, 7) === currentMonth &&
                              entries.some(
                                (e) =>
                                  e.month_id === m.id &&
                                  e.player_id === player.id,
                              ),
                          );
                          const contact = contacts.find(
                            (c) => c.player_id === player.id,
                          );
                          return (
                            <ReactFragment key={player.id}>
                              <tr>
                                <td>{playerLink(player.id)}</td>
                                <td>
                                  {membership
                                    ? leagueLabel(membership.league)
                                    : tr("Bez trenutne lige")}
                                </td>
                                <td>{contact?.phone || "—"}</td>
                                <td>{contact?.email || "—"}</td>
                                <td>
                                  <button
                                    aria-expanded={editingContact === player.id}
                                    onClick={() =>
                                      setEditingContact(
                                        editingContact === player.id
                                          ? null
                                          : player.id,
                                      )
                                    }
                                  >
                                    {tr("Uredi")}
                                  </button>{" "}
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={async () => {
                                      if (
                                        !window.confirm(
                                          player.name +
                                            "\n\n" +
                                            tr(
                                              "Trajno izbrisati igrača? Izbrisat će se i svi njegovi mečevi, rezultati, članstva i kontaktni podaci.",
                                            ),
                                        )
                                      )
                                        return;
                                      if (
                                        await action(() =>
                                          db.rpc("delete_league_player", {
                                            target_player: player.id,
                                          }),
                                        )
                                      )
                                        setEditingContact(null);
                                    }}
                                  >
                                    {tr("Izbriši igrača")}
                                  </button>
                                </td>
                              </tr>
                              {editingContact === player.id && (
                                <tr>
                                  <td
                                    colSpan={5}
                                    style={{ whiteSpace: "normal" }}
                                  >
                                    <form
                                      onSubmit={form(async (f) => {
                                        const playerName = field(f, "name");
                                        if (!playerName) return;
                                        if (
                                          await action(() =>
                                            db.rpc("edit_league_player", {
                                              target_player: player.id,
                                              player_name: playerName,
                                              player_phone:
                                                field(f, "phone") || null,
                                              player_email:
                                                field(f, "email") || null,
                                            }),
                                          )
                                        )
                                          setEditingContact(null);
                                      })}
                                    >
                                      <label className="filter">
                                        {tr("Ime igrača")}
                                        <input
                                          name="name"
                                          required
                                          defaultValue={player.name}
                                        />
                                      </label>
                                      <label className="filter">
                                        {tr("Telefon")}
                                        <input
                                          name="phone"
                                          type="tel"
                                          defaultValue={contact?.phone ?? ""}
                                        />
                                      </label>
                                      <label className="filter">
                                        {tr("E-pošta")}
                                        <input
                                          name="email"
                                          type="email"
                                          defaultValue={contact?.email ?? ""}
                                        />
                                      </label>
                                      <button disabled={busy}>
                                        {tr("Spremi")}
                                      </button>
                                    </form>
                                  </td>
                                </tr>
                              )}
                            </ReactFragment>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
            {adminView === "players" && (
              <section className="draft">
                <h2>{tr("Nova mjesečna liga")}</h2>
                <form
                  onSubmit={form(async (f) => {
                    const date = field(f, "month") + "-01";
                    const league = Number(f.get("league"));
                    await action(() =>
                      db
                        .from("months")
                        .insert({
                          season: activeSeason,
                          month: date,
                          league,
                          published: false,
                        })
                        .select("id")
                        .single()
                        .then((result) => {
                          if (result.data) S(result.data.id);
                          return result;
                        }),
                    );
                  })}
                >
                  <label className="filter">
                    {tr("Sezona")}
                    <select name="season" defaultValue={activeSeason}>
                      <option value={activeSeason}>{activeSeason}</option>
                    </select>
                  </label>
                  <label className="filter">
                    {tr("Razdoblje")}
                    <input
                      name="month"
                      type="month"
                      required
                      min="2026-01"
                      max="2027-12"
                    />
                  </label>
                  <label className="filter">
                    {tr("Liga")}
                    <select name="league">
                      {leagueNumbers.map((i) => (
                        <option value={i} key={i}>
                          {leagueLabel(i)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button disabled={busy}>{tr("Kreiraj skicu lige")}</button>
                </form>
              </section>
            )}
            {adminView !== "directory" &&
              (month ? (
                <div className="period-filters">
                  <label className="filter">
                    {tr("Razdoblje")}
                    <select
                      value={month.month}
                      onChange={(e) => {
                        const options = months.filter(
                          (m) =>
                            m.season === month.season &&
                            m.month === e.target.value,
                        );
                        S(
                          (
                            options.find((m) => m.league === month.league) ??
                            options[0]
                          ).id,
                        );
                      }}
                    >
                      {seasonPeriods.map((period) => (
                        <option key={period} value={period}>
                          {period.slice(5, 7) + "/" + period.slice(0, 4)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {
                    <label className="filter">
                      {tr("Liga")}{" "}
                      <select
                        value={selected}
                        onChange={(e) => S(+e.target.value)}
                      >
                        {sameMonthLeagues.map((m) => (
                          <option key={m.id} value={m.id}>
                            {leagueLabel(m.league)}
                            {!m.published ? " · " + tr("Skica") : ""}
                          </option>
                        ))}
                      </select>
                    </label>
                  }
                  <div className="league-totals">
                    <span>{tr("Svi igrači")} <b>{eligible.length}</b></span>
                    <span>{tr("Mečevi")} <b>{list.filter(g => g.sets.length).length}</b></span>
                  </div>
                </div>
              ) : (
                !busy && <p>{tr("Još nema dostupnih mjesečnih liga.")}</p>
              ))}
            {month && (adminView === "players" || adminView === "results") && (
              <section key={selected} className={adminView === "results" ? "entry" : "roster"}>
                <h2>
                  {leagueLabel(month.league)} · {month.month.slice(5, 7)}/
                  {month.month.slice(0, 4)}
                </h2>
                <div className="publication">
                  <span className="status-badge">
                    {tr(
                      month.season_approved
                        ? "Zaključano"
                        : month.published
                          ? "Objavljeno"
                          : "Skica",
                    )}
                  </span>
                  {adminView === "players" && !month.season_approved && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        void action(() =>
                          db
                            .from("months")
                            .update({
                              published: !month.published,
                              season_approved: false,
                            })
                            .eq("id", selected),
                        )
                      }
                    >
                      {tr(month.published ? "Povuci objavu" : "Objavi ligu")}
                    </button>
                  )}
                </div>
                {adminView === "players" &&
                  month.month.slice(0, 7) < currentMonth &&
                  (() => {
                    const leagues = months.filter(
                      (m) =>
                        m.month === month.month && m.season === month.season,
                    );
                    const approved = leagues.every((m) => m.season_approved);
                    return approved ? (
                      <p>{tr("Razdoblje je zaključano.")}</p>
                    ) : (
                      <button
                        disabled={busy || !leagues.every((m) => m.published)}
                        onClick={() =>
                          void action(() =>
                            db
                              .from("months")
                              .update({ season_approved: true })
                              .in(
                                "id",
                                leagues.map((m) => m.id),
                              ),
                          )
                        }
                      >
                        {tr("Odobri rezultate mjeseca za sezonu")}
                      </button>
                    );
                  })()}
                {adminView === "players" && (
                  <>
                    <details>
                      <summary>{tr("Pregled svih liga u mjesecu")}</summary>
                      <div className="league-overview">
                        {sameMonthLeagues.map((m) => (
                          <div key={m.id}>
                            <button onClick={() => S(m.id)}>
                              {leagueLabel(m.league)}
                            </button>
                            <ul>
                              {players
                                .filter((p) =>
                                  entries.some(
                                    (e) =>
                                      e.month_id === m.id &&
                                      e.player_id === p.id,
                                  ),
                                )
                                .map((p) => (
                                  <li key={p.id}>{p.name}</li>
                                ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </details>
                    <h3>
                      {tr("Članovi lige")} ({eligible.length}
                      {!canExtend && "/" + rosterLimit})
                    </h3>
                    {canEditRoster && !canExtend && freeRosterSlots === 0 && (
                      <p>{tr("Liga je popunjena. Maksimalno je 10 igrača.")}</p>
                    )}
                    {canExtend && (
                      <form
                        onSubmit={form(
                          (f) =>
                            void action(() =>
                              db
                                .from("entries")
                                .insert({
                                  month_id: selected,
                                  player_id: Number(f.get("player")),
                                }),
                            ),
                        )}
                      >
                        {selector("player", rosterCandidates)}
                        <button
                          type="submit"
                          disabled={busy || !rosterCandidates.length}
                        >
                          {lang === "hr" ? "Dodaj igrača" : "Add player"}
                        </button>
                        {!rosterCandidates.length && (
                          <span>
                            {lang === "hr"
                              ? "Svi registrirani igrači već imaju ligu za ovaj mjesec."
                              : "All registered players already have a league this month."}
                          </span>
                        )}
                      </form>
                    )}
                    {month.published &&
                      !canExtend &&
                      !month.season_approved && (
                        <p>
                          {tr(
                            "Za uređivanje sastava najprije povucite objavu lige.",
                          )}
                        </p>
                      )}
                    {canEditRoster && (
                      <>
                        {nextRoster.length > 0 && (
                          <details>
                            <summary>
                              {tr(
                                "Prijedlog sastava iz prethodnog zaključenog razdoblja",
                              )}{" "}
                              ({nextRoster.length})
                            </summary>
                            <p>
                              {tr(
                                "Prijedlog primjenjuje prijelaz po dva igrača prema poretku, kad postoje susjedne lige i barem četiri igrača s odigranim mečem.",
                              )}
                            </p>
                            <ul>
                              {nextRoster.map((p) => (
                                <li key={p.id}>{p.name}</li>
                              ))}
                            </ul>
                            {!canExtend &&
                              nextRoster.length > freeRosterSlots && (
                                <p>
                                  {tr(
                                    "Prijedlog premašuje broj slobodnih mjesta. Dodaj igrače pojedinačno.",
                                  )}
                                </p>
                              )}
                            <button
                              disabled={
                                busy ||
                                (!canExtend &&
                                  nextRoster.length > freeRosterSlots)
                              }
                              onClick={() =>
                                void action(() =>
                                  db
                                    .from("entries")
                                    .insert(
                                      nextRoster.map((p) => ({
                                        month_id: selected,
                                        player_id: p.id,
                                      })),
                                    ),
                                )
                              }
                            >
                              {tr("Dodaj predložene igrače")}
                            </button>
                          </details>
                        )}
                        <p>
                          {tr(
                            "Igrača s upisanim rezultatom nije moguće ukloniti. Uklanjanjem igrača brišu se i njegovi neodigrani parovi.",
                          )}
                        </p>
                      </>
                    )}
                    <div className="scroll">
                      <table>
                        <thead>
                          <tr>
                            <th scope="col">#</th>
                            <th scope="col">{tr("Igrač")}</th>
                            <th scope="col">{tr("Mečevi")}</th>
                            {canEditRoster && (
                              <th scope="col">{tr("Uredi")}</th>
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {displayRank.map((p, index) => {
                            const playerMatches = list.filter(
                              (g) => g.a === p.id || g.b === p.id,
                            );
                            const hasResult = playerMatches.some(
                              (g) => g.sets.length > 0,
                            );
                            return (
                              <tr key={p.id}>
                                <td>{index + 1}</td>
                                <td>{playerLink(p.id)}</td>
                                <td>{p.played}</td>
                                {canEditRoster && (
                                  <td>
                                    {!playerMatches.length &&
                                      draftTargets.length > 0 && (
                                        <form
                                          onSubmit={form(
                                            (f) =>
                                              void action(() =>
                                                db
                                                  .from("entries")
                                                  .update({
                                                    month_id: Number(
                                                      f.get("target"),
                                                    ),
                                                  })
                                                  .eq("month_id", selected)
                                                  .eq("player_id", p.id),
                                              ),
                                          )}
                                        >
                                          <select
                                            name="target"
                                            aria-label={
                                              tr("Premjesti igrača") +
                                              " " +
                                              p.name
                                            }
                                            disabled={busy}
                                            required
                                            defaultValue=""
                                          >
                                            <option value="">
                                              {tr("Odaberi ligu")}
                                            </option>
                                            {draftTargets.map((m) => (
                                              <option value={m.id} key={m.id}>
                                                {leagueLabel(m.league)}
                                              </option>
                                            ))}
                                          </select>
                                          <button disabled={busy}>
                                            {tr("Premjesti")}
                                          </button>
                                        </form>
                                      )}
                                    <button
                                      type="button"
                                      disabled={busy || hasResult}
                                      onClick={() =>
                                        void action(() =>
                                          playerMatches.length
                                            ? db.rpc("remove_draft_player", {
                                                league_month_id: selected,
                                                roster_player_id: p.id,
                                              })
                                            : db
                                                .from("entries")
                                                .delete()
                                                .eq("month_id", selected)
                                                .eq("player_id", p.id),
                                        )
                                      }
                                    >
                                      {tr("Ukloni igrača")}
                                    </button>
                                    {hasResult && (
                                      <div>{tr("Ima upisan rezultat")}</div>
                                    )}
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                          {Array.from(
                            { length: canExtend ? 0 : freeRosterSlots },
                            (_, index) => {
                              const slot = rank.length + index + 1;
                              return (
                                <tr key={"empty-" + slot}>
                                  <td>{slot}</td>
                                  <td>{tr("Slobodno mjesto")}</td>
                                  <td>—</td>
                                  {canEditRoster && (
                                    <td>
                                      {rosterCandidates.length > 0 && (
                                        <form
                                          aria-label={
                                            tr("Slobodno mjesto") + " " + slot
                                          }
                                          onSubmit={form((f) => {
                                            if (!busy && freeRosterSlots > 0)
                                              void action(() =>
                                                db
                                                  .from("entries")
                                                  .insert({
                                                    month_id: selected,
                                                    player_id: Number(
                                                      f.get("player"),
                                                    ),
                                                  }),
                                              );
                                          })}
                                        >
                                          {selector("player", rosterCandidates)}
                                          <button type="submit" disabled={busy}>
                                            {tr("Dodaj u ligu")}
                                          </button>
                                        </form>
                                      )}
                                    </td>
                                  )}
                                </tr>
                              );
                            },
                          )}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
                {adminView === "results" && !month.season_approved && (
                  <>
                    <div className="entry-title">
                      <h3 id="match-entry">{tr("Unos rezultata")}</h3>
                      {(scoreA || scoreB) && <button type="button" disabled={busy} onClick={() => {
                        setScoreA(""); setScoreB("");
                        document.querySelector<HTMLSelectElement>(".score-picker select")?.focus();
                      }}>+ {tr("Novi meč")}</button>}
                    </div>
                    <div className="score-picker">
                      <label>
                        {tr("Prvi igrač")}
                        <select
                          value={scoreA}
                          onChange={(e) => setScoreA(e.target.value)}
                        >
                          <option value="">{tr("Odaberi igrača")}</option>
                          {eligible
                            .filter((p) => String(p.id) !== scoreB)
                            .map((p) => (
                              <option value={p.id} key={p.id}>
                                {p.name}
                              </option>
                            ))}
                        </select>
                      </label>
                      <label>
                        {tr("Drugi igrač")}
                        <select
                          value={scoreB}
                          onChange={(e) => setScoreB(e.target.value)}
                        >
                          <option value="">{tr("Odaberi igrača")}</option>
                          {eligible
                            .filter((p) => String(p.id) !== scoreA)
                            .map((p) => (
                              <option value={p.id} key={p.id}>
                                {p.name}
                              </option>
                            ))}
                        </select>
                      </label>
                    </div>
                    {scoreA &&
                      scoreB &&
                      scoreA !== scoreB &&
                      (() => {
                        const first = Number(scoreA),
                          second = Number(scoreB);
                        const a = Math.min(first, second),
                          b = Math.max(first, second);
                        const existing = list.find(
                          (g) => g.a === a && g.b === b,
                        );
                        const initial = (existing?.sets ?? []).map((set) =>
                          first === a ? set : [set[1], set[0]],
                        );
                        return (
                          <div className="score-sheet">
                            {!!existing?.sets.length && <p className="notice">{tr("Uredi spremljeni rezultat")}</p>}
                            <ScoreForm
                              key={selected + ":" + first + ":" + second}
                              names={[name(first), name(second)]}
                              initial={initial}
                              playedOn={existing?.played_on ?? today}
                              busy={busy}
                              tr={tr}
                              onSave={async (values, played_on) => {
                                const sets = values.map((set) =>
                                  first === a ? set : [set[1], set[0]],
                                );
                                return await action(() =>
                                  existing
                                    ? db
                                        .from("matches")
                                        .update({ sets, played_on })
                                        .eq("id", existing.id)
                                    : db
                                        .from("matches")
                                        .upsert(
                                          {
                                            month_id: selected,
                                            a,
                                            b,
                                            sets,
                                            played_on,
                                          },
                                          { onConflict: "month_id,a,b" },
                                        ),
                                );
                              }}
                            />
                          </div>
                        );
                      })()}
                  </>
                )}
              </section>
            )}
            {month && (adminView === "results" || adminView === "overview") && (
              <>
                {adminView === "overview" && (
                  <nav aria-label={tr("Prikaz")}>
                    {["Ljestvica", "Rezultati", "Sezona", "Najaktivniji"].map(
                      (t) => (
                        <button
                          className={tab === t ? "active" : ""}
                          aria-pressed={tab === t}
                          key={t}
                          onClick={() => T(t)}
                        >
                          {tr(t)}
                        </button>
                      ),
                    )}
                  </nav>
                )}
                <section>
                  {tab === "Rezultati" && (
                    <details>
                      <summary>{tr("Trenutna ljestvica")}</summary>
                      {rankingTable(rank, false, month)}
                    </details>
                  )}
                  <h2>
                    {seasonal
                      ? tr("Sezona") + " " + seasonLabel(month.season)
                      : tab === "Najaktivniji"
                        ? tr(tab) + " · " + seasonLabel(month.season)
                        : tr(tab)}
                  </h2>
                  {tab === "Najaktivniji" ? (
                    <div className="scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>#</th>
                            <th>{tr("Igrač")}</th>
                            <th>{tr("Odigrani mečevi")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activityRank.map((p, i) => (
                            <tr key={p.id}>
                              <td>
                                {activityRank.findIndex(
                                  (row) => row.count === p.count,
                                ) + 1}
                              </td>
                              <td>{playerLink(p.id)}</td>
                              <td>{p.count}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {!activityRank.length && (
                        <p>{tr("Još nema odigranih mečeva u sezoni.")}</p>
                      )}
                    </div>
                  ) : seasonal ? (
                    <div className="scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>#</th>
                            <th>{tr("Igrač")}</th>
                            <th>{tr("Mečevi")}</th>
                            <th>{tr("Pobjede")}</th>
                            <th>{tr("Porazi")}</th>
                            <th>{tr("Setovi +/−")}</th>
                            <th>{tr("Poeni +/−")}</th>
                            <th>{tr("Bodovi")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {seasonRank.map((p) => (
                            <tr key={p.id}>
                              <td>{seasonPositionById.get(p.id)}</td>
                              <td>{playerLink(p.id)}</td>
                              <td>{p.played}</td>
                              <td>{p.wins}</td>
                              <td>{p.played - p.wins}</td>
                              <td>
                                {p.sw}:{p.sl}
                              </td>
                              <td>
                                {p.pw}:{p.pl}
                              </td>
                              <td>
                                {p.points.toLocaleString(lang, {
                                  maximumFractionDigits: 1,
                                })}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {!seasonRank.length && (
                        <p>{tr("Još nema članova u objavljenim ligama.")}</p>
                      )}
                    </div>
                  ) : tab === "Ljestvica" ? (
                    rankingTable(rank, false, month)
                  ) : (
                    <>
                      {resultFilters}
                      {exportButton}
                      {filteredResults.length ? (
                        <ul className="match-list" aria-label={tr("Rezultati")}>
                          {displayedResults.slice(0,visibleCount).map(({ match: g, league }) => {
                                const won = g.sets.filter(
                                  ([a, b]) => a > b,
                                ).length;
                                const lost = g.sets.length - won;
                                const formatTime = (value?: string | null) =>
                                  value
                                    ? new Date(value).toLocaleString(
                                        lang === "hr" ? "hr-HR" : "en-GB",
                                        { timeZone: "Europe/Zagreb" },
                                      )
                                    : "—";
                                return (
                                  <li key={g.id}>
                                    <div className="match-info">
                                      <small>{leagueLabel(league.league)} · {g.played_on?.split("-").reverse().join(".") ?? league.month.slice(0,7)}</small>
                                      <div>{playerLink(g.a)} <b>{won}:{lost}</b> {playerLink(g.b)}</div>
                                      <span>{g.sets.map(set => set.join(":")).join(", ")}</span>
                                    </div>
                                    <details>
                                      <summary>{lang === "hr" ? "Detalji" : "Details"}</summary>
                                      <dl>
                                        {[
                                          ["ID", g.id], ["Sezona", seasonLabel(league.season)],
                                          ["Razdoblje", league.month.slice(5,7) + "/" + league.month.slice(0,4)],
                                          ["Pobjednik", name(won > lost ? g.a : g.b)],
                                          ["Termin", formatTime(g.starts_at)], ["Teren", g.court ?? "-"],
                                          ["Vrijeme unosa", formatTime(g.result_entered_at)],
                                          ["Status lige", tr(league.season_approved ? "Zaključano" : league.published ? "Objavljeno" : "Skica")]
                                        ].map(([label, value]) => <div key={label}><dt>{tr(String(label))}</dt><dd>{value}</dd></div>)}
                                      </dl>
                                    </details>
                                    <div className="match-actions">
                                      <button
                                        type="button"
                                        disabled={
                                          busy || league.season_approved
                                        }
                                        onClick={() => {
                                          setAdminView("results");
                                          S(g.month_id);
                                          setResultToEdit(g);
                                        }}
                                      >
                                        {tr("Uredi rezultat")}
                                      </button>{" "}
                                      <button
                                        type="button"
                                        disabled={
                                          busy || league.season_approved
                                        }
                                        onClick={async () => {
                                          if (
                                            !window.confirm(
                                              tr(
                                                "Trajno izbrisati meč i njegov rezultat?",
                                              ) +
                                                " " +
                                                name(g.a) +
                                                " — " +
                                                name(g.b),
                                            )
                                          )
                                            return;
                                          if (
                                            await action(() =>
                                              db
                                                .from("matches")
                                                .delete()
                                                .eq("id", g.id)
                                                .select("id")
                                                .single(),
                                            )
                                          ) {
                                            if (
                                              g.month_id === selected &&
                                              [
                                                Number(scoreA),
                                                Number(scoreB),
                                              ].includes(g.a) &&
                                              [
                                                Number(scoreA),
                                                Number(scoreB),
                                              ].includes(g.b)
                                            ) {
                                              setScoreA("");
                                              setScoreB("");
                                            }
                                          }
                                        }}
                                      >
                                        {tr("Izbriši meč")}
                                      </button>
                                    </div>
                                  </li>
                                );
                              })}
                        </ul>
                      ) : (
                        <p>{tr("Još nema mečeva za ovaj prikaz.")}</p>
                      )}
                      {displayedResults.length > visibleCount && (
                        <button onClick={() => setVisibleCount(n => n + 20)}>
                          {lang === "hr" ? "Prikaži još" : "Show more"} ({visibleCount} / {displayedResults.length})
                        </button>
                      )}
                    </>
                  )}
                </section>
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("admin-content")!).render(<App />);
