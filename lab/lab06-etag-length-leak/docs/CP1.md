# CP1 - Private Metadata Reconnaissance

This is a step-by-step solution guide for the metadata reconnaissance checkpoint.

## Objective

Show that normal detailed private notes search can produce different response metadata for a known hit and a known miss.

CP1 is calibration. In CP2, you will use attacker-origin browser behavior to infer one bounded prefix property without reading the victim response body, headers, status code, ETag, or Content-Length.

## Why CP1 Uses Known Values

Known controls:

- `release` is the detailed search hit.
- `no-such-volume` is the detailed search miss.

The goal is to prove this chain:

```text
private search branch
-> rendered private response size changes
-> ETag bucket changes
-> browser revalidation sends If-None-Match
```

## Prerequisites

| Item                | Value                          |
| ------------------- | ------------------------------ |
| Victim app          | `http://localhost:5006`        |
| Tool                | Browser DevTools or Burp Suite |
| Recommended browser | Chromium / Chrome              |

Before starting, open the victim app so the local training session exists.

## Key Rule

Reading victim response metadata directly is allowed only in CP1.

```text
DevTools/Burp evidence = reconnaissance evidence
Attacker-origin proof = CP2 evidence
```

## Step-by-Step Solution

### Step 1 - Open the known miss in detailed view

#### Request

```http
GET /me/notes/search?q=no-such-volume&view=detailed HTTP/1.1
Host: localhost:5006
```

#### Expected Response

```http
HTTP/1.1 200 OK
Cache-Control: private, max-age=0, must-revalidate
ETag: W/"fff-..."
Content-Type: text/html; charset=utf-8
```

#### Reason

The detailed miss renders the smaller empty state and produces the shorter validator bucket.

### Step 2 - Trigger revalidation for the known miss

#### Request

Reload the same URL or repeat the request after the browser has cached the validator.

Look for:

```http
If-None-Match: W/"fff-..."
```

#### Expected Response

```http
HTTP/1.1 304 Not Modified
Cache-Control: private, max-age=0, must-revalidate
ETag: W/"fff-..."
```

#### Reason

The browser stored the private response validator and sent it back through `If-None-Match`.

### Step 3 - Open the known hit in detailed view

#### Request

```http
GET /me/notes/search?q=release&view=detailed HTTP/1.1
Host: localhost:5006
```

#### Expected Response

```http
HTTP/1.1 200 OK
Cache-Control: private, max-age=0, must-revalidate
ETag: W/"1000-..."
Content-Type: text/html; charset=utf-8
```

#### Reason

The detailed hit renders richer result cards and match context, which creates the longer validator bucket.

### Step 4 - Trigger revalidation for the known hit

#### Request

Reload the same URL or repeat the request after the browser has cached the validator.

Look for:

```http
If-None-Match: W/"1000-..."
```

#### Expected Response

```http
HTTP/1.1 304 Not Modified
Cache-Control: private, max-age=0, must-revalidate
ETag: W/"1000-..."
```

#### Reason

The CP1 proof is that the browser can carry the longer validator back through `If-None-Match`. CP1 is reconnaissance only; the request-size boundary behavior is used later in CP2.

### Step 5 - Compare the two controls

| Query            | Rendered response | First-load ETag bucket | Revalidation proof      |
| ---------------- | ----------------- | ---------------------- | ----------------------- |
| `no-such-volume` | smaller empty view | `W/"fff-..."`          | `If-None-Match` present |
| `release`        | larger result view | `W/"1000-..."`         | `If-None-Match` present |

Conclusion:

```text
1. Detailed search miss renders a smaller response.
2. Detailed search hit renders a larger response.
3. ETag bucket differs: fff vs 1000.
4. Revalidation can carry that validator back via If-None-Match.
5. CP1 is reconnaissance only.
```

## Expected Answer

A valid CP1 answer should include:

- the two calibration routes;
- the short and long ETag buckets;
- the revalidation request header;
- a response-size comparison for the known hit and miss;
- a statement that direct metadata inspection is CP1-only reconnaissance.

## Validation

Reference command validation:

```bash
./tests/test_checkpoints.sh
```

## Common Failure Cases

- Treating CP1 metadata inspection as the final attacker-origin proof.
- Comparing Compact view instead of Detailed view.
- Missing the reload/revalidation request.
- Reporting response body content as the CP2 result.
