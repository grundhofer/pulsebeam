# PulseBeam

Ein anonymer Team-Check ohne Konto: ein kurzer Puls in jedem Sprint und ein geführter Check im Quartal, an einem
festen Team-Link. Einzelne Antworten speichert der Server nie dauerhaft, nur die Summen, und erst ab drei Antworten.
Gezeigt wird zuerst, wo das Team uneinig ist. Daten in der EU, keine Analyse-Skripte.

**Stand:** Etappe 1 von v0.1 ist gebaut, lokal und nicht eingecheckt: Team anlegen, Team-Raum, Moderationslink,
Löschen. Pulse und Checks folgen.

- [`PLAN.md`](PLAN.md): Konkurrenz, Umfang, Architektur, Anonymität, Etappen mit Abnahme, Risiken, Entscheidungen.
- [`AGENTS.md`](AGENTS.md): Befehle, Aufbau und die Regeln dieses Repositorys.
- [`docs/`](docs/): Ansichten, Herkunft übernommener Dateien, sebaro-Lücken.

```sh
pnpm install
pnpm dev        # App, Worker und Durable Object in einem Prozess: http://localhost:5173
pnpm checks     # alles, was die CI prüft (außer dem Audit)
```

Gebraucht werden Node 22, pnpm und Python 3.10.

Ein Geschwister von RetroBeam und IdeaBeam, in der Gestaltung von sebaro. Lizenz: AGPL-3.0-or-later
([`LICENSE`](LICENSE)); die sebaro-Kopie ist MIT, ihre Schriften OFL-1.1, Zeichen und Icons des Produkts sind
vorbehalten ([`REUSE.toml`](REUSE.toml)).
