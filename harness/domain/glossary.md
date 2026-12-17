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
| Líder | The person who builds the schedule; an e-mail on the allowed list who signs in (R11). All leaders can do everything | `leaders` table, `addLeader` |
| Visitante | Anyone not signed in: reads schedules, edits nothing | `currentLeader()` returns null |
| Link de entrada | One-time link e-mailed to a leader, valid 15 minutes | `login_tokens`, `requestLoginToken`, `consumeLoginToken` |
| Sessão | A signed-in browser, 30 days, cookie `church_ops_session` | `sessions`, `leaderForSession` |
| Link da escala | A leader's secret, read-only URL (`/escala/<token>`) to send to volunteers; one per leader, renewable (R12) | `share_links`, `rotateShareLink`, `shareLinkForLeader` |
| Vaga aberta | A place in a role at a service that nobody has taken yet, shown on the public schedule | `PublicRole.open` in `src/domain/public-schedule.ts` |
| Música | A song in the shared catalogue: title and optional default key | `songs` table, `createSong` |
| Repertório | The ordered list of songs (with key) for one service | `event_songs` table, `eventRepertoire` |
| Cifra | A song's chord chart: plain text with chords on their own line above the lyrics, written in the default key and shown transposed to each service's key (R17) | `songs.chart`, `transposeChart` |
| Tom | The musical key a song is played in (G, F#, Bb, Am…); per repertoire line, defaulting to the song's | `event_songs.key`, `normalizeKey` |
