/**
 * Fill a database with FICTITIOUS data for demos and screenshots.
 * Never load real people here: names and contacts of volunteers are personal
 * data. Usage: PGLITE_DIR=data/demo npm run db:seed
 */
import { getDb } from "../src/db/client";
import * as repo from "../src/data/repo";

const db = await getDb();
if ((await repo.listMinistries(db)).length > 0) {
  console.log("Database already has data — nothing done.");
  process.exit(0);
}

await repo.addLeader(db, "lider@example.test");
const worship = await repo.createMinistry(db, "Louvor");
const vocal = (await repo.createRole(db, worship.id, "Vocal", 2)).id;
const guitar = (await repo.createRole(db, worship.id, "Violão")).id;
const keys = (await repo.createRole(db, worship.id, "Teclado")).id;
const drums = (await repo.createRole(db, worship.id, "Bateria")).id;
const media = await repo.createMinistry(db, "Mídia");
const sound = (await repo.createRole(db, media.id, "Mesa de som")).id;
const slides = (await repo.createRole(db, media.id, "Projeção")).id;

const people: [string, number[]][] = [
  ["Alice Teste", [vocal]],
  ["Bruno Exemplo", [guitar, vocal]],
  ["Carla Demo", [keys]],
  ["Diego Ficção", [drums]],
  ["Elisa Modelo", [vocal, slides]],
  ["Fábio Amostra", [sound]],
  ["Gabi Fictícia", [sound, slides]],
];
const ids: number[] = [];
for (const [name, roleIds] of people) ids.push((await repo.createVolunteer(db, { name, roleIds })).id);

const sundays = ["2027-01-03", "2027-01-10", "2027-01-17", "2027-01-24", "2027-01-31"];
const events: number[] = [];
for (const date of sundays) events.push((await repo.createEvent(db, { title: "Culto de domingo", date, time: "19:00" })).id);
await repo.addUnavailability(db, ids[0], "2027-01-10", "viagem");
await repo.assign(db, { eventId: events[0], roleId: vocal, volunteerId: ids[0] });
await repo.assign(db, { eventId: events[0], roleId: guitar, volunteerId: ids[1] });
await repo.assign(db, { eventId: events[0], roleId: sound, volunteerId: ids[5] });

console.log(`Seeded: 2 ministries, ${people.length} volunteers, ${events.length} events.`);
process.exit(0);
