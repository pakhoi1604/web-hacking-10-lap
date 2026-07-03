# CP3 - Defended Redirect Topology

CP3 verifies that secure mode removes the state-dependent redirect topology.

## Predict

Before you run secure mode, predict whether seeing a landing page means the
defense failed.

## Run Secure Mode

```bash
cd /home/khoipham/Projects/web-hacking-10-lap/lab/lab08-xss-leak-redireacts
docker compose -f docker-compose.yml -f docker-compose.secure.yml \
  up --build victim redirect-targets attacker observer proxy
```

The secure overlay sets `LAB_MODE=secure`.

## Verify Redirects

The lab uses different localhost ports to create different origins while
keeping cookie behavior simple for the logged-in victim model.

Log in with each provided account:

```text
maya / maya123
alex / alex123
sam  / sam123
```

After login, visiting `/` should always lead to:

```text
http://127.0.0.1:5508/
```

The landing page is the common Landing Portal. Use the `Location` origin as
your redirect-topology evidence.

The core fix is removing secret-dependent redirect topology. Headers are
supporting mitigations; they do not fix the leak if secret state still chooses
the redirect target.

## Evidence

Record:

- insecure and secure `Location` origins side by side,
- a note showing that secure mode collapses to `http://127.0.0.1:5508/`,
- optional browser-runner output if you rerun the harness.

## Explain

Answer these questions in a short note:

- Why landing visibility is not the same as a leak.
- Why the defense is about removing secret-dependent redirect topology.
- Why headers are supporting mitigations rather than the primary fix.

## Rerun Harness

```bash
SAMPLE_COUNT=3 docker compose --profile runner run --rm browser-runner
sed -n '1,220p' results/phase5/summary.md
```

Expected harness behavior:

- insecure scenarios infer different targets,
- secure scenarios collapse to `landing`.

Role-specific toy content is available after the common landing design at
victim `/role-area`; it is not encoded in the redirect hostname.
