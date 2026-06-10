# CP3: Remediation and Regression

This is a step-by-step solution guide for the defense checkpoint.

## Objective

Remove the ETag length oracle and prove that private notes routes no longer leak private-state-dependent validators while public asset caching still works.

## Prerequisites

- Victim app: `http://localhost:5006`
- Attacker harness: `http://localhost:5106`
- Browser DevTools or Burp Suite
- CP1 and CP2 should already show the insecure metadata leak and attacker-origin measurement comparison.
- Docker Compose secure overlay: `docker-compose.secure.yml`

## Step-by-Step Solution

### Step 1 - Run secure mode

#### Request

```bash
docker compose -f docker-compose.yml -f docker-compose.secure.yml up --build
```

#### Expected Response

```text
victim: http://localhost:5006
attacker harness: http://localhost:5106
```

#### Reason

Secure mode uses the same victim app with hardened cache behavior. It is the regression target for CP3.

### Step 2 - Verify the private notes landing page

#### Request

```http
GET /me/notes HTTP/1.1
Host: localhost:5006
```

#### Expected Response

```http
HTTP/1.1 200 OK
Cache-Control: no-store
```

No `ETag` header should be present.

#### Reason

Private user-specific pages should not store validators in secure mode.

### Step 3 - Verify private search metadata is removed

#### Request

```http
GET /me/notes/search?q=release&view=detailed HTTP/1.1
Host: localhost:5006
```

#### Expected Response

```http
HTTP/1.1 200 OK
Cache-Control: no-store
```

No `ETag` header should be present.

#### Reason

`Cache-Control: no-store` prevents storing and revalidating the private response. Removing private ETags removes the private-state-dependent validator shape that powered CP1 and CP2.

### Step 4 - Verify a CP2 candidate route is also covered

#### Request

```http
GET /me/notes/search?q=FLAG%7Bm&view=detailed HTTP/1.1
Host: localhost:5006
```

#### Expected Response

```http
HTTP/1.1 200 OK
Cache-Control: no-store
```

No `ETag` header should be present.

#### Reason

The remediation must cover the route shape used for attacker-origin measurements.

### Step 5 - Verify public asset caching still works

#### Request

```http
GET /styles.css HTTP/1.1
Host: localhost:5006
```

#### Expected Response

```http
HTTP/1.1 200 OK
Cache-Control: public, max-age=300
```

#### Reason

The fix should target private user-specific pages. Public static assets can still use ordinary caching.

### Step 6 - Confirm attacker measurements are non-informative

#### Request

Open the attacker harness in secure mode:

```http
GET / HTTP/1.1
Host: localhost:5106
```

Run measurements for the CP2 candidate routes.

#### Expected Response

```text
The raw rows no longer show a consistent private-state branch for the candidate set.
```

#### Reason

Without private validators, the second browser navigation has no private-state-dependent `If-None-Match` shape to reflect.

### Step 7 - Run regression tests

#### Request

```bash
./tests/test_secure.sh
```

#### Expected Response

```text
Lab06 secure checkpoints passed
```

#### Reason

The regression script should fail if private routes regain ETags, lose `no-store`, or if public asset caching is accidentally disabled.

## Expected Answer

- Private notes/search routes emit `Cache-Control: no-store`.
- Private notes/search routes do not emit ETags.
- Public static assets still emit public caching.
- The attacker-origin raw rows no longer show a consistent private-state branch.

## Validation

Reference command validation:

```bash
./tests/test_secure.sh
```

Secure-mode routes:

```text
/me/notes
/me/notes/search?q=release&view=detailed
/me/notes/search?q=FLAG%7Bm&view=detailed
/styles.css
```

## Evidence Checklist

- Secure-mode headers for private notes and search routes.
- Public asset cache header for `/styles.css`.
- Attacker-origin raw measurement notes showing no consistent private-state branch.
- Regression test output.

## Common Failure Cases

- Leaving private ETags enabled in secure mode.
- Using `no-cache` instead of `no-store` for private routes.
- Disabling all caching, including public static assets.
- Forgetting to rebuild the secure-mode containers before testing.
