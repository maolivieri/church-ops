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
| Som | The sound team's area: desk patch, snakes, mixes and the desk label, saved as versions (R18–R20) | `src/domain/sound.ts`, `src/app/som/` |
| Fader | One of the 30 strips of the sound desk; each has a page A and a page B (the desk's two layers) | `SoundData.faders` |
| A = B | A fader that is the same on both pages: its label cell is whole, otherwise split A (top) / B (bottom) | `Fader.same`, `sideB` |
| Entrada (da mesa) | A physical input of the desk (1–32, ST1-2, FX1…), free text | `Side.in` |
| Medusa | A snake: the cable bundle from stage to desk; there are two (E esquerda, D direita), with inputs (`01E`), AUX outputs (`AUX4D`) and inactive connectors | `SoundData.medusas`, `snakeCells` |
| Conector | A snake connector, e.g. `05E` = input 05 of the left snake | `Side.con` |
| Patch | Which snake connector feeds which desk input and channel | `deskInputs`, `soundWarnings` |
| Mix / efeito / matrix | The 14 monitor mixes (with the AUX output each leaves by), 4 effects and 4 matrixes | `SoundData.mixes`, `fx`, `mtx` |
| Etiqueta (da mesa) | The strip of labels taped over the faders, in exact millimetres, with a printer correction (%) | `cellSize`, `tapePieces` |
| Traseira da mesa | The back of the desk: 32 inputs in two rows of 16, each with the snake connector plugged in it, without channel names | `rearRows`, `SoundConfig.in1` |
| Resumo (do som) | One A4 sheet, front and back, with channels, mixes, effects, snakes and the back of the desk | `src/app/som/resumo/`, PDF `resumo` |
| Versão (do som) | An immutable snapshot of the whole sound area; saving or restoring makes a new one (R19) | `sound_versions`, `saveSoundVersion` |
| Minhas escalas | A signed-in person's own upcoming services, read-only (`/minhas-escalas`, R21) | `myAssignments`, `upcomingAssignments` |
| Senha provisória | A password a leader types for a volunteer; it must be changed at the first sign-in (R21) | `setTemporaryPassword`, `volunteers.must_change_password` |
| Tom | The musical key a song is played in (G, F#, Bb, Am…); per repertoire line, defaulting to the song's | `event_songs.key`, `normalizeKey` |
