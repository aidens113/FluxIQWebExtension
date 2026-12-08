# Brief: fleet / docs (worker)

Goal: operators and self-hosters can add compute hosts, run pools and understand the security model, from
the docs alone. Design sections 2 to 12 and 14 (as built; read the other fleet reports in
`reports/fleet/` first). Read `_shared.md` first.

Owns: `CORE/docs/architecture/compute-hosts.md` (new), and the compute sections of
`CORE/docs/architecture/dedicated-browser-environments.md` and `CORE/docs/architecture/cloud-platform.md`
(edit only the parts compute changes: the `vm` driver becomes compute hosts, and the single-machine case).

Must not touch: code; Core's README; `docs/fluxnodes/**`.

Write, plainly, with no web words except inside an example:
- what a compute host is;
- joining (the prompt form and the automation forms);
- pools and their settings, and the self-host file section;
- what the panel shows;
- offline hosts and drain;
- profiles moving between hosts and their effect on start time (with the measured numbers from the profiles
  report);
- the security model in plain words: dedicate the machine, the signed images, revocation, what a host can and
  cannot be told to do, and network isolation;
- troubleshooting (a host that did not join, a host that is offline, "needs update").

Introduce every name before an example uses it.

Acceptance: the structure audit is clean; every command and setting named matches the built code (list the
files you checked in the report).
