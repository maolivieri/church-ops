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
| R11 | Only a signed-in leader may change schedules or registrations; visitors read only. A leader is an e-mail on the `leaders` list and signs in with a one-time link (15 min) that opens a 30-day session. A non-leader e-mail gets the same answer but no link; at most 3 links per e-mail per 15 min. Every action checks this on the server. | `canEdit`, `linkState`, `mayRequestLink` in `src/domain/access.ts`; `requireLeader` in `src/app/session.ts`; `consumeLoginToken` in `src/data/repo.ts` | `test/access.test.ts`; `test/auth.test.ts`; `e2e/schedule.spec.ts` |
| R12 | The public schedule shows only service date/time/title and, per ministry and role, volunteer **names** plus one "vaga aberta" per missing person — never e-mails, warnings, unavailability, candidates or monthly load. It opens only with a leader's secret link (one per leader; renewing replaces only that leader's; removing the leader kills it); an unknown or renewed token is a 404. The page has no header, forms or links. | `buildPublicSchedule` in `src/domain/public-schedule.ts`; `publicSchedule`, `rotateShareLink`, `shareLinkValid` in `src/data/repo.ts`; `src/app/escala/[token]/page.tsx`; `src/proxy.ts` | `test/public-schedule.test.ts`; `test/visitor-actions.test.ts`; `e2e/schedule.spec.ts` — "a leader shares a read-only schedule link…" |
