# CP3: Secure Mode Verification and Remediation Write-Up

## 1. Technical Goal

CP3 proves that secure mode closes the unsafe ordering bugs while still allowing legitimate Unicode where the policy permits it. It also requires a short remediation write-up that connects the secure-mode evidence back to the insecure behavior observed in CP1 and CP2.

This checkpoint is evidence-based and writing-based, not flag-based.

## 2. Burp Suite Workflow

1. Restart Lab04 in secure mode.
2. Repeat the CP1 registration sequence in the browser through Burp:
    - register `café`
    - attempt to register `café`
3. Send the duplicate registration request to Repeater and confirm that it is rejected.
4. Repeat the CP2 request in Repeater:

```http
GET /docs/%EF%BC%8Fadmin/scholarship-review HTTP/1.1
Host: 127.0.0.1:5004
```

5. Confirm that the route escape is rejected and no `FLAG{...}` value is returned.
6. Open `/docs/caf%C3%A9` through Repeater and confirm a legitimate Unicode docs slug still works.
7. Use the Burp evidence collected in CP1, CP2, and CP3 to write a short remediation note.

Recommended write-up structure:

1. Identify the vulnerable comparison or route decision.
2. Name which representation was checked first.
3. Name which representation was used later.
4. Explain the secure order.
5. Propose at least one regression test.

## 3. Completion Criteria

Student completes CP3 when secure mode evidence and the remediation write-up show all of these:

- Duplicate canonical username creation is blocked
- Session-backed profile lookup stays aligned with the canonical account
- Scholarship review route mismatch is blocked
- No flag is returned in secure mode
- `/docs/caf%C3%A9` remains a valid docs slug
- Identity remediation normalizes before uniqueness, session authorization, and profile lookup
- Route remediation: decode once, normalize, validate route boundaries, then dispatch
- Diagnostics remediation escapes raw input before display
- Policy remediation avoids blanket rejection of legitimate Unicode identifiers
- At least one named regression test would fail in insecure mode and pass in secure mode

## 4. Evidence To Submit

- Burp response showing duplicate username rejection
- Burp response showing scholarship review route rejection
- Burp response showing accepted `/docs/caf%C3%A9`
- Burp request or response references from CP1 and CP2
- A short remediation write-up using the structure above
- One proposed regression test name and expected result
- A short note explaining why secure mode is not a blanket Unicode rejection policy

## 5. Automated Check

Run the secure regression script and the documentation regression suite:

```bash
node --test tests/*.test.js
./tests/test_secure.sh
```

The scripts support the technical claims. The instructor should still grade the remediation write-up for correctness, specificity, and whether the proposed remediation preserves legitimate Unicode support.
