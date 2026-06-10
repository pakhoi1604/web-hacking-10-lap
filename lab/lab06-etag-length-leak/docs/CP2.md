# CP2: Bounded Prefix Oracle

This is a step-by-step solution guide for the attacker-origin checkpoint.

## Objective

Use raw attacker-visible browser history measurements to infer one bounded prefix property of a hidden private note.

Target property:

```text
which one candidate appears to be the next character after FLAG{
```

Do not claim that you read the private note, read the full value, or dumped notes.

## Prerequisites

- Victim app: `http://localhost:5006`
- Attacker harness: `http://localhost:5106`
- Browser DevTools or Burp Suite
- CP1 reconnaissance should already show that detailed private search creates different metadata buckets.

## Step-by-Step Solution

### Step 1 - Explore the victim app normally

#### Request

Open the victim app:

```http
GET / HTTP/1.1
Host: localhost:5006
```

Then open Private Notes and try a search in Detailed view:

```http
GET /me/notes/search?q=release&view=detailed HTTP/1.1
Host: localhost:5006
```

#### Expected Response

The victim app shows a normal MangaVault private notes search page with Compact and Detailed view controls.

#### Reason

The CP2 route is a real private HTML page discovered through normal product use.

### Step 2 - Prepare a small candidate set

#### Request

Use the public training prefix:

```text
FLAG{
```

Build one concrete route for each candidate:

```text
/me/notes/search?q=FLAG%7Bm&view=detailed
/me/notes/search?q=FLAG%7Bx&view=detailed
/me/notes/search?q=FLAG%7Br&view=detailed
/me/notes/search?q=FLAG%7B7&view=detailed
```

#### Expected Response

You now have four concrete victim paths. They are not placeholders and they do not require the attacker page to generate more candidates.

#### Reason

The required checkpoint is bounded. It asks for one next-character inference, not full value recovery.

### Step 3 - Collect raw attacker-origin rows

#### Request

Open the attacker harness:

```http
GET / HTTP/1.1
Host: localhost:5106
```

Paste the four concrete paths into the attacker page.

Use `Run once` first if you want to confirm that the measurement window opens and raw rows appear. Use `Run 5 times` for checkpoint evidence.

#### Expected Response

The attacker-origin page opens one reusable measurement window from the button click, navigates that same window through the victim paths, returns it to an attacker-origin marker page before each history read, and displays raw browser-visible rows only:

```text
path                                             run  initial  final  delta  outcome   elapsed_ms
/me/notes/search?q=FLAG%7Bm&view=detailed        1    4        5      1      measured  1650
/me/notes/search?q=FLAG%7Bm&view=detailed        2    7        8      1      measured  1640
/me/notes/search?q=FLAG%7Bx&view=detailed        1    10       12     2      measured  1540
/me/notes/search?q=FLAG%7Bx&view=detailed        2    14       16     2      measured  1535
```

Actual values can vary by browser and machine. The important evidence is the raw rows, not an attacker-page answer.

#### Reason

The attacker page navigates one controlled browser window to real victim HTML routes, then returns the window to an attacker-origin marker page before reading `history.length`. It cannot read the protected response. It records only candidate path, run number, history length values, delta, outcome, and elapsed milliseconds.

The measurement step places the navigation request near the server request-size limit with a neutral navigation component. The branch comes from request size plus the one-byte `If-None-Match` length difference, not from the request being cross-origin.

### Step 4 - Reason from the rows

#### Request

No new HTTP request is required. Compare repeated rows for the candidate set.

#### Expected Response

Your answer should identify which one candidate forms the distinct raw measurement cluster.

#### Reason

The attacker page does not decide the answer for you. The final proof is your interpretation of repeated raw browser measurements.

### Step 5 - State what was not read

#### Request

No new HTTP request is required. Write the visibility boundary in your answer.

#### Expected Response

```text
The attacker-origin page did not read the victim response body, headers, status, ETag, or Content-Length.
It observed only raw browser history measurements and elapsed milliseconds.
Cannot observe: response body, response headers, HTTP status, ETag, Content-Length
```

#### Reason

This separates blind browser-side inference from direct metadata inspection in CP1.

## Expected Answer

- Include the raw measurement rows or a faithful copy of the table.
- Identify which one candidate forms the distinct repeated cluster.
- Bounded inference: the hidden private note appears to have next character `<candidate>` after `FLAG{`.
- State that the attacker-origin page did not read response body, headers, status, ETag, or Content-Length.

Do not claim:

```text
I read the private note.
I read the full value.
I dumped notes.
The attacker page supplied the inference.
```

## Validation

Reference command validation:

```bash
./tests/test_checkpoints.sh
```

Internal reference candidate routes:

```text
/me/notes/search?q=FLAG%7Bm&view=detailed
/me/notes/search?q=FLAG%7Bx&view=detailed
/me/notes/search?q=FLAG%7Br&view=detailed
/me/notes/search?q=FLAG%7B7&view=detailed
```

## Evidence Checklist

- Victim-app notes showing where the private notes search route came from.
- Raw attacker-origin rows for the four concrete candidate routes.
- Five observations per candidate for final checkpoint evidence.
- One bounded next-character inference reasoned from raw rows.
- Explanation that no response body, headers, status, ETag, or Content-Length were read by the attacker origin.

## Common Failure Cases

- Continuing beyond the bounded CP2 target.
- Reporting final checkpoint evidence from fewer than five observations per candidate.
- Treating the attacker page as if it produced the final inference.
- Using direct HTTP metadata as final CP2 proof.
- Entering placeholder text instead of concrete encoded paths.
