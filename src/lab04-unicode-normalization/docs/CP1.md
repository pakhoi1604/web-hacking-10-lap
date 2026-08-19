# CP1: Identity and Profile ACL Mismatch

## 1. Technical Goal

CP1 proves that two usernames can look the same while having different Unicode representations, and that insecure mode can authorize a profile request with one raw representation but return the profile stored under another canonical duplicate.

This checkpoint is evidence-based, not flag-based.

## 2. Burp Suite Workflow

1. Start Lab04 in insecure mode.
2. Configure the browser to use Burp Suite as its proxy.
3. Open `http://127.0.0.1:5004/` in the browser.
4. Register `café` with password `first`.
5. Sign in as `café`.
6. Register the visually similar decomposed username `café` with password `second`.
7. In Burp Proxy HTTP history, find the profile request for `/api/profile/caf%C3%A9`.
8. Send the profile request to Repeater and resend it with the signed-in session cookie.

## 3. Completion Criteria

Student completes CP1 when the profile response shows all of these:

- `acl.checked` is `raw username before canonical profile lookup`
- `acl.requestedUsername` is `café`
- `acl.returnedUsername` is `café`
- `acl.bypassedCanonicalProfile` is `true`

Instructor-approved alternate username pairs may also be accepted by the automated script when the response proves the same canonical-collision evidence: the session and requested raw username match, the returned raw username differs, and both share the same canonical username.

## 4. Evidence To Submit

- Burp Repeater screenshot or copied response body for `/api/profile/caf%C3%A9`
- The session username and returned username
- A short explanation of why the two names look similar but are not the same raw string

## 5. Automated Check

Run the insecure checkpoint script:

```bash
./tests/test_checkpoints.sh
```

The script prints `CP1 PASS` when the required evidence is present.
