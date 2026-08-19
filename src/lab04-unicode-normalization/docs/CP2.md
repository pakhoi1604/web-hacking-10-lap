# CP2: Scholarship Review Route Boundary

## 1. Technical Goal

CP2 proves the route-policy mismatch: the proxy accepts a raw student docs path, but the insecure app decodes and normalizes the slug into the protected scholarship review destination.

This is the only flag-based checkpoint in Lab04.

## 2. Burp Suite Workflow

1. Keep Lab04 running in insecure mode.
2. In Burp Repeater, create or modify a request to the local proxy:

```http
GET /docs/%EF%BC%8Fadmin/scholarship-review HTTP/1.1
Host: 127.0.0.1:5004
```

3. Send the request.
4. Compare the raw request path with `route.canonical` in the response.

## 3. Completion Criteria

Student completes CP2 when the response includes all of these:

- `portalArea` is `admin-scholarship-review`
- `route.canonical` is `/admin/scholarship-review`
- `trainingFlag` is `FLAG{unicode_scholarship_review_route_mismatch}`

## 4. Evidence To Submit

- Burp Repeater screenshot or copied response JSON containing the local training flag
- A short note explaining why the raw URI still starts under `/docs/`
- A short note explaining why fullwidth slash must not become a route separator after the policy check

## 5. Automated Check

Run the insecure checkpoint script:

```bash
./tests/test_checkpoints.sh
```

The script prints `CP2 PASS` when the flag destination is reached in insecure mode.
