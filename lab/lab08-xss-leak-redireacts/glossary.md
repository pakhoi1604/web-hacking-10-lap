# Lab08 Glossary

- **XS-Leak**: Cross-site information leak. The attacker cannot read a
  cross-origin response, but may infer state through browser side effects.
- **Observation surface**: A browser behavior exposed to normal page
  JavaScript, such as a CSP violation event, popup state, or resource event.
- **Ground truth**: Server-side or harness-side facts used for validation only.
  Ground truth is not allowed as the attacker oracle.
- **Debug endpoint**: A teaching, validation, or grading endpoint that may show
  server-side truth. Debug endpoints are allowed for study after an experiment,
  but forbidden as the CP2 inference oracle.
- **Negative control**: A baseline where every victim state redirects to the
  same target. A valid state oracle must stop distinguishing states here.
- **Redirect topology**: The shape of redirect targets and hostnames, independent
  of response body content.
