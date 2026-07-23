# Runtime contract

- Node.js: `20.18.1` (Docker image)
- Next.js: `14.2.6` mặc định; `14.2.10` là patched control
- React: `18.3.1`
- Router: Pages Router
- Mode: production (`next build` rồi `next start`)
- Route: non-dynamic SSR (`pages/dos.js` với `getServerSideProps`)
- Deployment: self-hosted Linux container
- External cache: none
- Published origin: `http://127.0.0.1:3007`

Compose có đúng một service `victim`; không mount cache service hoặc proxy.
