# Upstream PoC Provenance

The local attacker follows Salvatore Abello's Babelo redirect-host choreography:

```text
https://blog.babelo.xyz/posts/cross-site-subdomain-leak/
```

Preserved local contract:

- `SOCKETLIMIT = 255`;
- holder hosts `sleep0.attacker.test` through `sleep254.attacker.test`;
- long holder path `/360` with a 360-second server hold;
- blocker host `sleep1234.attacker.test`;
- comparator host/path `ajjjjjjj.attacker.test/ajjjjjjj`;
- low 500 ms clock host/path `00000000000000000000.attacker.test/ssleep/500`;
- top-level victim navigation and frame-only comparisons;
- cache busting;
- cleanup through `AbortController`;
- fixed `result > 500` branch.

This is a Chromium M138-or-earlier runtime hypothesis, not a cross-browser
guarantee.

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
