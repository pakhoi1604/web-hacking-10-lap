# Divergence Table

| Area | Upstream-style behavior | Local Lab08 behavior | Reason |
| --- | --- | --- | --- |
| Browser | Real Chromium with normal connection limits | Pinned LinuxServer Chromium image, version recorded in `contracts/images.json` | Reproducible native amd64/arm64 fixture |
| Hostnames | Public challenge hostnames | Docker-only `.test` names | No host DNS or public exposure |
| Victim target | Challenge application URL | `auth.victim.test/login` | Minimal role-dependent redirect contract |
| Holders | Many long requests on attacker-controlled hosts | `0.attacker.test` through `254.attacker.test` | Preserve connection-pool pressure locally |
| Comparator | Immediate attacker-controlled route | `ajjjjjjj.attacker.test/ajjjjjjj` | Preserve timing comparison route |
| Clock | Fixed wait route | `clock500.attacker.test/clock500` | Preserve the 500 ms timing boundary |
| Classifier | Fixed threshold branch | `result > 500` unchanged | No post-hoc tuning |
| GUI | User controls a browser | Host opens `https://127.0.0.1:3001/` Selkies GUI | Keep lab usable without host browser setup |
| Defense | Not part of this fixture | Not implemented | Insecure-only plan |
