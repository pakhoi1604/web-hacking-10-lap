# CP1 - Insecure Redirect Topology

CP1 proves that the insecure victim endpoint leaks logged-in victim state
through the redirect `Location`. This checkpoint is local-only and uses
validation data after the redirect to understand what happened.

## Predict

Before you run the lab, predict whether `maya`, `alex`, and `sam` will all
land on the same redirect origin.

## Run

```bash
cd /home/khoipham/Projects/web-hacking-10-lap/lab/lab08-xss-leak-redireacts
docker compose up --build victim redirect-targets attacker observer proxy browser
```

Open noVNC:

```text
http://127.0.0.1:6080
```

Inside Docker Chromium, open:

```text
https://victim.lab08.test/
```

Use these training accounts:

```text
maya / maya123
alex / alex123
sam  / sam123
```

Log in with each provided account. The browser should automatically follow the
post-login redirect chain through the victim entrypoint and land on the selected
redirect target.

## Verify

Inspect the redirect response `Location` header from the victim entrypoint. In
insecure mode, the observed origin should not be the same for every account.

```text
account | observed Location origin
--------|-------------------------
maya    |
alex    |
sam     |
```

Do not check debug events until after filling your table.

The redirect target shows a portal dashboard. You may see portal labels such as
Guest Portal, User Portal, or Admin Portal after navigation completes. The CP1
evidence is still the `Location` origin selected by the victim session.
The vulnerability is that secret state selects a different redirect topology.

## Evidence

Record at least one of the following:

- A redirect-chain screenshot or Burp history showing `POST /login` followed by
  `GET /` and the resulting cross-origin `Location`.
- Your completed account -> observed `Location` origin table.

## Explain

Answer these questions in a short note:

- What changed between the three accounts.
- Why portal content is not the CP1 proof.
- Why the `Location` origin is the evidence you want.

Victim `/debug/events` and observer ground truth may be used after the redirect
to validate server-side behavior. They are not CP2 attacker inference sources.
