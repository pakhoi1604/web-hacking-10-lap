# Lab08 Glossary

- **XS-Leak**: Cross-site information leak. The attacker cannot directly read a
  cross-origin response, but may infer secret state through browser side
  effects.
- **Oracle**: The signal or rule the attacker uses to infer state. In CP2, the
  oracle must be built only from attacker-origin browser signals.
- **Attacker-origin signal**: Data exposed to JavaScript running on the attacker
  origin, such as a CSP violation event or fetch outcome. It excludes victim
  response bodies, headers, cookies, DOM, debug endpoints, and logs.
- **CSP violation event**: A browser `securitypolicyviolation` event emitted
  when Content Security Policy blocks an action. CP2 uses these events as a CSP
  browser policy side-effect baseline.
- **Redirect topology**: The shape of redirect destinations, especially target
  origins. In insecure mode, topology differs by state even though target
  responses are uniform.
- **Ground truth**: Server-side or harness-side facts used to validate an
  experiment, such as the victim state and actual redirect target. Ground truth
  is not allowed as the attacker oracle.
- **Debug endpoint**: A teaching, validation, or grading endpoint that exposes
  server-side truth. Debug endpoints may be used after an experiment, but not as
  CP2 inference sources.
- **Negative control**: A baseline where all states redirect to the same target.
  A valid state oracle should stop distinguishing states under this condition.
- **Secure mode**: The defended runtime mode where all training accounts
  redirect to one common landing origin.
- **Validation boundary**: The line between attacker-visible evidence and
  validation-only evidence. Lab reports should label this boundary explicitly.
