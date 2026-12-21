import React, { useState } from "react";

export function ScoreForm({
  names,
  initial,
  playedOn,
  busy,
  tr,
  onSave,
}: {
  names: [string, string];
  initial: number[][];
  playedOn: string;
  busy: boolean;
  tr: (s: string) => string;
  onSave: (sets: number[][], playedOn: string) => Promise<boolean>;
}) {
  const [date, setDate] = useState(playedOn);
  const [scores, setScores] = useState(() =>
    Array.from({ length: 3 }, (_, i) => [
      initial[i]?.[0]?.toString() ?? "",
      initial[i]?.[1]?.toString() ?? "",
    ]),
  );
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    const sets: number[][] = [];
    let wins = 0,
      losses = 0,
      gap = false;
    for (const [left, right] of scores) {
      if (!left && !right) {
        gap = true;
        continue;
      }
      const a = Number(left),
        b = Number(right);
      if (
        gap ||
        left === "" ||
        right === "" ||
        !Number.isInteger(a) ||
        !Number.isInteger(b) ||
        a < 0 ||
        b < 0 ||
        wins === 2 ||
        losses === 2 ||
        Math.max(a, b) < 11 ||
        (Math.max(a, b) === 11 && Math.abs(a - b) < 2) ||
        (Math.max(a, b) > 11 && Math.abs(a - b) !== 2)
      ) {
        setError(tr("Provjeri setove: do 11, razlika dva poena."));
        return;
      }
      sets.push([a, b]);
      if (a > b) wins++;
      else losses++;
    }
    if (wins !== 2 && losses !== 2) {
      setError(tr("Unesi završen meč na dva dobivena seta."));
      return;
    }
    setError("");
    setSaved(await onSave(sets, date));
  }
  return (
    <form className="score-form" onSubmit={submit}>
      <label className="filter">
        {tr("Datum meča")}
        <input
          type="date"
          required
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setSaved(false);
          }}
        />
      </label>
      <div className="score-grid">
        <div className="score-grid-heading">
          <span>{tr("Set")}</span>
          {names.map((name, i) => (
            <strong key={i}>{name}</strong>
          ))}
        </div>
        {scores.map((pair, index) => (
          <div className="score-grid-row" key={index}>
            <span>{index + 1}.</span>
            {pair.map((value, side) => (
              <input
                key={side}
                disabled={busy}
                type="number"
                min="0"
                max="9999"
                step="1"
                inputMode="numeric"
                aria-label={names[side] + " · " + tr("Set") + " " + (index + 1)}
                value={value}
                onChange={(e) => {
                  setSaved(false);
                  setScores((old) =>
                    old.map((p, i) =>
                      i === index
                        ? p.map((v, j) => (j === side ? e.target.value : v))
                        : p,
                    ),
                  );
                }}
              />
            ))}
          </div>
        ))}
      </div>
      <small>{tr("Treći set ostavi prazan kod rezultata 2:0.")}</small>
      {saved && (
        <p role="status" className="success">
          {tr("Rezultat je spremljen.")}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <button disabled={busy}>{tr("Spremi rezultat")}</button>
    </form>
  );
}
