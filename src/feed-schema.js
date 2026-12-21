import { z } from "astro/zod";

const name = z.string().trim().min(2).max(150).regex(/^[^<>\r\n]+$/);
const date = z.iso.date();
const player = z.strictObject({
  rank: z.int().positive(),
  name,
  country: z.string().regex(/^[A-Z]{3}$/),
  change: z.int(),
  points: z.number().positive(),
  photo: z.string().regex(/^https:\/\/portal\.psasquashtour\.com\/players\/[\da-z]+\/(?:pro|broadcast)_headshot(?:\?v=[\da-z]+)?$/i),
});
const top = z.array(player).length(20).refine(rows =>
  rows.every((p, index) => p.rank === index + 1 && (!index || p.points <= rows[index - 1].points))
  && new Set(rows.map(p => p.name)).size === rows.length,
  "PSA mora imati 20 različitih igrača po redu od prvog do dvadesetog mjesta."
);
export const psaSnapshot = z.strictObject({
  date,
  men: top,
  women: top,
  croatianPlayers: z.array(player.extend({ gender: z.enum(["male", "female"]), country: z.literal("CRO") })),
});

const event = z.strictObject({ name, city: name, from: date, to: date });
const competition = event.extend({
  type: name,
  tentative: z.boolean(),
  cancelled: z.boolean().optional(),
  href: z.string().regex(/^https:\/\/europeansquash\.com\/event\/[a-z\d-]+\/$/),
});
export const localTournaments = z.array(competition.extend({
  href: z.url({ protocol: /^https$/ }).optional(),
  to: date.optional(),
}).transform(row => ({ ...row, to: row.to ?? row.from }))
  .refine(row => row.from <= row.to, "Završetak turnira ne može biti prije početka."));
const league = event.extend({
  href: z.string().regex(/^https:\/\/skvosh\.in\/competitions\/liga-skvosh-klub-medimurje(?:-zene)?$/),
});
const validEvents = rows => new Set(rows.map(row => row.href)).size === rows.length
  && rows.every(row => row.from <= row.to);
export const esfSnapshot = z.strictObject({
  date, tournaments: z.array(competition).min(1).refine(validEvents, "Neispravni termini ili duplikati turnira."),
});
export const skvoshSnapshot = z.strictObject({
  date, leagues: z.array(league).length(2).refine(validEvents, "Neispravni termini ili duplikati liga."),
});

export function zagrebDate(time = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Zagreb" }).format(time);
}
