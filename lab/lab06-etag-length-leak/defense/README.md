# Lab06 Defense Notes

Secure mode is the CP3 remediation target and is implemented by the shared
victim app with `LAB_MODE=secure`.

The hardened behavior disables private-page ETags, returns `Cache-Control:
no-store`, and preserves public static asset caching.

The active Lab06 surface is MangaVault Private Notes Search. Secure mode must
cover `/me/notes` and `/me/notes/search?...` routes because those pages are
private, user-specific HTML representations.
