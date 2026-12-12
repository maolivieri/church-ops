# Glossary

Ticket authors write in Portuguese; code is in English. This table is the
bridge.

| Term (pt-BR) | Meaning | In code |
| ------------ | ------- | ------- |
| Ministério | A team that serves at services: louvor, mídia, recepção… | `ministries` table, `createMinistry` in `src/data/repo.ts` |
| Função | A role inside a ministry (vocal, teclado, câmera), with how many people each service needs | `roles` table (`needed`), `createRole` |
| Voluntário | A person who serves in one or more roles | `volunteers` + `volunteer_roles` |
| Indisponibilidade | A day a volunteer said they cannot serve | `unavailability` table, `addUnavailability` |
| Culto / evento | A service on a day and time; every role of every ministry is a slot at it | `events` table (`date` YYYY-MM-DD, `time` HH:MM) |
| Vaga | One role at one event, to be filled by `needed` people | `eventSchedule`, `coverage` |
| Escala | The set of assignments of an event (or of a month) | `assignments` table, `eventSchedule` |
| Escalar | Assign a volunteer to a role at an event | `assign` in `src/data/repo.ts` |
| Bloqueio | A problem that stops an assignment | `Issue` with `level: "error"` in `src/domain/schedule.ts` |
| Aviso | A problem the leader sees but may accept | `Issue` with `level: "warning"` |
| Carga do mês | How many assignments a volunteer has in the event's month | `monthLoad` |
| Líder | The person who builds the schedule (no login yet — everyone is a leader) | — |
