# Unicode Samples for Lab04

This catalog supports observation and remediation. It is not a payload cheat sheet. Use the samples only in the local lab and focus on what changes between raw text, decoded text, normalized text, proxy decisions, app decisions, and storage keys.

## Portal UI boundary

The visible portal is a login-to-dashboard workflow. It intentionally does not present helper APIs as primary actions.

Helper endpoints remain documented for local analysis:

- `/api/inspect?value=...`
- `/api/proxy-view`
- `/api/accounts`

External analysis aid:

- CyberChef: `https://gchq.github.io/CyberChef/`

Risk taught:

- A training UI can accidentally teach endpoint hunting instead of the intended workflow if every helper API is shown as a portal action.

Remediation:

- Keep helper APIs in docs and tests.
- Keep the visible portal focused on realistic student actions.
- Validate UI structure with `U-UI-001`.

## Canonical equivalence

Sample pair:

- `café`
- `cafe` plus a combining acute accent

Required CP1 pair:

- `café` - composed form: `U+0063 U+0061 U+0066 U+00E9`
- `café` - decomposed form: `U+0063 U+0061 U+0066 U+0065 U+0301`
- Account/password setup: `café | first` and `café | second`

In CP1, "same username" means visually the same to a human, not the same raw Unicode string.

Observe:

- The two strings can look similar.
- Their raw code points differ.
- NFC can make them compare the same.

Risk taught:

- Raw uniqueness checks can miss duplicates when later login, profile ACL, or lookup uses a normalized form.

Remediation:

- Normalize before uniqueness checks.
- Store and compare one canonical account key.
- Use the same canonical identity key for session authorization and profile lookup.

Practice:

- Which code point appears in the decomposed form?
- Which validation matrix row covers this case?
- What should secure mode return for the second registration?

## Session-backed profile ACL mismatch

Sample group:

- A signed-in session for `café`.
- A second account named `cafe` plus a combining acute accent.
- A profile request for `/api/profile/caf%C3%A9`.

Observe:

- The raw session username and raw requested username can match.
- In insecure mode, profile lookup can still use the canonical key shared by a different raw account.
- The response labels the raw ACL check, canonical lookup key, and returned username.

Risk taught:

- Authorization and resource lookup can disagree even inside one application layer.
- A profile page is a clearer teaching surface than a bare login response because learners can see session identity, requested identity, and returned identity together.

Remediation:

- Bind sessions to a canonical account key.
- Run profile ACL and profile lookup against the same canonical representation.
- Reject canonical collisions before account creation.

Practice:

- Why does checking the raw requested username before canonical lookup create ambiguity?
- Which field proves the returned profile is not the same raw account as the session?
- Why does this remain a local training scenario instead of a real target?

## Compatibility mapping

Sample group:

- Fullwidth Latin letters.
- Kelvin sign as a compatibility character.

Observe:

- NFKC can fold compatibility characters into simpler forms.
- This can change what an allowlist or uniqueness check sees.

Risk taught:

- Validation before compatibility normalization can approve text that later compares as a protected value.

Remediation:

- Choose the normalization form per field.
- Apply allowlists after canonicalization.

Practice:

- Why is NFKC useful for some identifiers but not a universal rule?
- Why should passwords not silently reuse username normalization rules?

## Confusable visual similarity

Sample group:

- Latin letters beside Greek or Cyrillic lookalikes.
- Account display names that look similar but have different code points.

Observe:

- Normalization may not change visually confusing text.
- Code point inspection reveals the difference.

Risk taught:

- Visual spoofing is a user-interface and policy problem, not only a normalization problem.

Remediation:

- Use a documented sensitive-identifier policy.
- Reject or warn on mixed-script and known-confusable account IDs.

Practice:

- Which source family supports this policy: Unicode standards, peer-reviewed research, or conference demos?
- Why can display names allow broader text than account IDs?
- Why should a single-script Greek or Cyrillic learner ID be treated differently from a mixed-script lookalike?

## Legitimate internationalized identifiers

Sample group:

- A Latin identifier with accents.
- A Greek identifier using one script consistently.
- A Cyrillic identifier using one script consistently.

Observe:

- Secure mode does not block every non-ASCII identifier.
- The sensitive account-ID policy focuses on ambiguity: mixed scripts, known confusable-sensitive examples, empty-looking marks, and canonical collisions.

Risk taught:

- Overblocking can harm internationalization and teach the wrong lesson.
- Underblocking can make identity and authorization ambiguous.

Remediation:

- Document the account-ID policy.
- Keep display names broader than identity keys where the application supports it.
- Test both accepted legitimate examples and rejected ambiguous examples.

Practice:

- Which validation row protects against blanket non-ASCII rejection?
- What changes when a learner ID mixes Latin with Cyrillic characters?
- Which field can safely be broader: account ID, display name, route slug, or password?

## Combining marks

Sample group:

- A base letter followed by many combining marks.
- A string made only of combining marks.

Observe:

- The rendered output can be hard to read.
- Diagnostics must cap long code point lists and label representations.

Risk taught:

- Logs and UI can become misleading even without a classic injection exploit.

Remediation:

- Require a visible base character for identifiers.
- Cap diagnostic length and show code points separately.

Practice:

- Why does secure mode reject identifiers made only of marks?
- What should diagnostics show when the code point list is truncated?

## URL decoding order

Sample group:

- Malformed percent encodings.
- Double-encoded path controls.
- Fullwidth slash inside a docs slug.

Observe:

- A proxy can make a decision on one representation while the app routes another.
- Decoding twice can reveal path-control characters that were not visible to the first layer.

Risk taught:

- Security policy can fail when layers disagree about URL parsing and canonicalization.

Remediation:

- Decode exactly once with a defined parser.
- Reject malformed or ambiguous encodings.
- Apply route policy to the canonical representation.

Practice:

- Which validation rows cover route-policy mismatch?
- Why should proxy and app share the same assumptions in secure mode?

## Student portal flag destination

Sample group:

- Student docs route: `/docs/:slug`.
- Protected destination: `/admin/scholarship-review`.
- Local flag: available only when insecure mode normalizes a student docs slug into the protected destination.

Observe:

- The reverse proxy sees a student docs path.
- The app later decodes and normalizes the docs slug.
- In insecure mode, the canonical slug can become the admin scholarship review path.
- In secure mode, the same canonical route-boundary escape is rejected.

Risk taught:

- ACL checks can fail when layers disagree about which representation controls routing.
- A training flag is useful only as local evidence that the learner reached the intended destination.

Remediation:

- Apply route policy to the canonical representation.
- Reject canonical slugs that contain separators or traversal.
- Keep admin routes outside student docs routing.

Practice:

- Which validation row covers the student portal flag destination?
- What value does the proxy see, and what value does the app use after normalization?
- Why is this a route-boundary bug rather than a real external exploit?

## Legitimate Unicode route slugs

Sample group:

- A docs slug with an accented Latin letter.
- A docs slug written with one non-Latin script.

Observe:

- Secure mode can accept Unicode letters when the canonical slug stays inside one docs path segment.
- The same route policy still rejects encoded slashes, dot segments, malformed encodings, and double-encoded controls.

Risk taught:

- A route policy that rejects all non-ASCII text is simpler but may be unnecessarily hostile to internationalized content.
- A route policy that accepts Unicode without canonical boundary checks can let transformed text change routing meaning.

Remediation:

- Parse and decode the route once.
- Normalize the slug.
- Reject canonical slugs containing separators or dot traversal.
- Apply a documented allowlist to the canonical slug.

Practice:

- Why is `docs/café` different from a fullwidth slash that normalizes into `/admin`?
- Which validation row proves secure mode accepts legitimate Unicode route slugs?
- Which validation rows still block route-boundary escapes?
