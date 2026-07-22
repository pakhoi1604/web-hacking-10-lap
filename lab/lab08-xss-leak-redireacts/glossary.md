# Lab08 Glossary

- **XS-Leak**: A cross-site information leak. The attacker cannot directly read
  a cross-origin response but tries to infer state through browser side effects.
- **Redirect topology**: The redirect destination graph. In this lab,
  `auth.victim.test/login` redirects to different hostnames for fake roles.
- **Control plane**: The training UI at `auth.victim.test/lab` where a toy
  account login creates the `paper_role` cookie.
- **Data plane**: The attacker-origin PoC at `attacker.test`, which must not
  read victim data directly.
- **Holder connection**: A long-running request to `sleepN.attacker.test/360`
  used to occupy browser connection capacity.
- **Blocker**: The fixed `sleep1234.attacker.test/360` route used in the
  upstream-style choreography.
- **Comparator**: The immediate `ajjjjjjj.attacker.test/ajjjjjjj` route timed by
  the PoC.
- **Clock host**: `00000000000000000000.attacker.test/ssleep/500`, which waits 500 ms before
  responding. It is part of the frozen upstream-style choreography, not a tuned
  mitigation bypass.
- **Fixed threshold**: The preserved `result > 500` classifier.
- **Fixture success**: Docker services start, DNS works, and the GUI is
  reachable.
- **Oracle success**: The fixed PoC reproduces the predeclared browser behavior.
  Fixture success does not imply oracle success.
- **Forbidden signal**: Any body, header, cookie, DOM, server log, DNS log,
  debug endpoint, role input, or tuned threshold used as an attacker oracle.
- **Selkies**: The web GUI mechanism bundled in the pinned LinuxServer Chromium
  image. This lab does not use a custom noVNC/VNC browser stack.
