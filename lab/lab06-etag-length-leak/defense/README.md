# Lab06 Defense Notes

Secure mode is implemented by the shared victim app with `LAB_MODE=secure`.

The hardened behavior disables private-page ETags, returns `Cache-Control:
no-store`, adds same-origin resource isolation for the private script endpoint,
and blocks cross-site note writes when Fetch Metadata marks the request as
cross-site.
