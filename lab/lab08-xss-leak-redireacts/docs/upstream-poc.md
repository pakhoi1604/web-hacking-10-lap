# Upstream PoC Provenance

The local attacker follows the connection-pool timing pattern described in
Huli's DiceCTF 2022 writeup:

```text
https://blog.huli.tw/2022/02/08/en/what-i-learned-from-dicectf-2022/
```

Preserved local contract:

- `SOCKETLIMIT = 255`;
- holder hosts `0.attacker.test` through `254.attacker.test`;
- long holder path `/sleep1234`;
- blocker host `sleep1234.attacker.test`;
- comparator host/path `ajjjjjjj.attacker.test/ajjjjjjj`;
- 500 ms clock host/path `clock500.attacker.test/clock500`;
- popup plus iframe choreography;
- cache busting;
- cleanup through `AbortController`;
- fixed `result > 500` branch.

Permitted substitutions:

- external challenge origins are replaced by Docker-only `.test` origins;
- HTTPS challenge URLs are replaced by local HTTP origins inside the Docker lab;
- a small local training page opens the PoC through a real user click.

Forbidden changes:

- tuned threshold;
- tuned holder count;
- retry-based classifier;
- server-side verdict;
- observer or DNS log oracle;
- victim cookie/body/header/DOM read;
- role field on the attacker page.
