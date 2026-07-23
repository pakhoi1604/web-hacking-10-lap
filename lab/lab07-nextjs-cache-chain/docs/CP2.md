# CP2 — Data request và classification

Data request:

```bash
curl -i 'http://127.0.0.1:3007/poc?__nextDataReq=1'
```

Poison-shaped request cục bộ:

```bash
curl -i \
  -H 'x-now-route-matches: 1' \
  -H 'x-lab-marker: POISON-001' \
  'http://127.0.0.1:3007/poc?__nextDataReq=1'
```

Gate 2 pass khi response là JSON, có `POISON-001`, và Cache-Control chứa
`s-maxage=1`. Đây chưa phải DoS.
