# Business rules

Number rules so tickets, pull requests and tests can cite them (`R1`, `R2`…).
Never renumber; retire a rule by striking it through.

| #  | Rule | Enforced in | Tested in |
| -- | ---- | ----------- | --------- |
| R1 | A volunteer can only be assigned to a role they serve in. **Blocks.** | `checkAssignment` (`not-qualified`), `src/domain/schedule.ts` | `test/schedule.test.ts` — "blocks a volunteer who does not serve in the role" |
| R2 | The same volunteer cannot take the same role twice at one event. **Blocks.** | `checkAssignment` (`duplicate`); unique index on `assignments` | `test/schedule.test.ts` — "blocks the same volunteer twice…" |
| R3 | A volunteer may serve in more than one role at an event (small teams need it), but the leader is **warned**. | `checkAssignment` (`other-role`) | `test/schedule.test.ts` — "warns, without blocking…" |
| R4 | Assigning a volunteer on a day they marked as unavailable is allowed with a **warning**. | `checkAssignment` (`unavailable`) | `test/schedule.test.ts`, `test/repo.test.ts` — "returns warnings for an unavailable volunteer…" |
| R5 | A blocked assignment stores nothing. | `assign` in `src/data/repo.ts` | `test/repo.test.ts` — "refuses a blocked assignment and stores nothing" |
| R6 | Candidates for a slot exclude blocked volunteers and are ranked: no warnings first, then fewest assignments that month, then name (pt-BR order). | `rankCandidates` | `test/schedule.test.ts` — `rankCandidates` |
| R7 | Every role of every ministry is a slot at every event; a slot is filled when it has `needed` people. | `coverage`, `listEvents` | `test/schedule.test.ts` — `coverage`; `test/repo.test.ts` — "counts filled slots…" |
| R8 | Dates are calendar days (`YYYY-MM-DD`) and never shift with the server's timezone. | `src/domain/dates.ts` | `test/schedule.test.ts` — `dates` |
| R9 | Deleting an event deletes its assignments. | `deleteEvent`; FK cascade | `test/repo.test.ts` — "removes assignments with their event" |
| R10 | Ministry names are unique; a role name is unique within its ministry. | unique indexes in `src/db/schema.ts` | `test/repo.test.ts` — "reports a duplicate ministry…" |
