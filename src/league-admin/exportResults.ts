type Result = {
  match: {
    id: number;
    sets: [number, number][];
    a: number;
    b: number;
    played_on?: string | null;
    court: number | null;
  };
  league: { season: string; month: string; league: number };
};
export async function resultsWorkbook(
  rows: Result[],
  name: (id: number) => string,
  lang: string,
) {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook(),
    en = lang === "en";
  wb.creator = "Liga Zavrtnica";
  wb.created = new Date();
  const sheet = wb.addWorksheet(en ? "Results" : "Rezultati", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  const headers = en
    ? [
        "Match ID",
        "Season",
        "Month",
        "League",
        "Match date",
        "Player A",
        "Player B",
        "Games A:B",
        "Game 1 A:B",
        "Game 2 A:B",
        "Game 3 A:B",
        "Winner",
        "Court",
      ]
    : [
        "ID meča",
        "Sezona",
        "Mjesec",
        "Liga",
        "Datum meča",
        "Igrač A",
        "Igrač B",
        "Setovi A:B",
        "1. set A:B",
        "2. set A:B",
        "3. set A:B",
        "Pobjednik",
        "Teren",
      ];
  const widths = [12, 15, 14, 10, 16, 29, 29, 16, 15, 15, 15, 29, 10];
  sheet.columns = headers.map((header, i) => ({ header, width: widths[i] }));
  for (const { match: g, league: m } of rows) {
    const won = g.sets.filter(([a, b]) => a > b).length,
      lost = g.sets.length - won;
    sheet.addRow([
      g.id,
      m.season,
      new Date(m.month + "T00:00:00Z"),
      m.league,
      g.played_on ? new Date(g.played_on + "T00:00:00Z") : null,
      name(g.a),
      name(g.b),
      won + ":" + lost,
      ...[0, 1, 2].map((i) => g.sets[i]?.join(":") ?? ""),
      name(won > lost ? g.a : g.b),
      g.court,
    ]);
  }
  sheet.getColumn(3).numFmt = "mm/yyyy";
  sheet.getColumn(5).numFmt = "dd.mm.yyyy";
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, sheet.rowCount), column: headers.length },
  };
  sheet.getRow(1).height = 27;
  sheet.getRow(1).eachCell((c) => {
    c.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF203864" },
    };
    c.font = { name: "Arial", bold: true, color: { argb: "FFFFFFFF" } };
  });
  for (let i = 2; i <= sheet.rowCount; i++) {
    const row = sheet.getRow(i);
    row.height = 22;
    row.eachCell((c) => {
      c.font = { name: "Arial", size: 11 };
      if (i % 2 === 0)
        c.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFEFF3F8" },
        };
    });
  }
  return wb;
}
export async function downloadResults(
  rows: Result[],
  name: (id: number) => string,
  lang: string,
  filename: string,
) {
  const wb = await resultsWorkbook(rows, name, lang);
  const bytes = await wb.xlsx.writeBuffer();
  const blob = new Blob([new Uint8Array(bytes)], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob),
    link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
