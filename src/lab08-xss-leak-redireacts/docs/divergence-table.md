# Divergence Table

| Area | Upstream-style behavior | Local Lab08 behavior | Reason |
| --- | --- | --- | --- |
| Browser | Chromium connection scheduling | Pinned Chromium M138 primary-amd64 fixture | Chromium-only experimental condition |
| Hostnames | Public challenge hostnames | Docker-only `.test` names | No host DNS or public exposure |
| Victim target | Challenge application URL | `auth.victim.test/login` | Minimal role-dependent redirect contract |
| Holders | Many long requests on attacker-controlled hosts | `sleep0.attacker.test` through `sleep254.attacker.test` | Preserve connection-pool pressure locally |
| Comparator | Immediate attacker-controlled route | `ajjjjjjj.attacker.test/ajjjjjjj` | Preserve timing comparison route |
| Clock | Lexicographically lowest fixed wait route | `00000000000000000000.attacker.test/ssleep/500` | Preserve the upstream 500 ms timing boundary |
| Classifier | Fixed threshold branch | `result > 500` unchanged | No post-hoc tuning |
| GUI | User controls a browser | Host opens HTTP noVNC at `http://127.0.0.1:3001/vnc.html?autoconnect=true&resize=remote`; in-container browser remains pinned Chromium M138 | Keep lab usable without host browser setup while avoiding HTTPS GUI rendering issues |
| Defense | Not part of this fixture | Shipped `defense/` reference overlay with common `auth.victim.test/dashboard` destination | Evaluate topology-collapse defense while keeping Lab08 at M2 |
