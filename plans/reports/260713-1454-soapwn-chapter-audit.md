# Research Report: SOAPwn Chapter 7 Audit

**Timestamp:** 2026-07-13 14:54 ICT  
**Scope:** verify the supplied critical review; revise Chapter 7 only. No Lab 05 source exists or was claimed to exist.

## Contents

1. Summary
2. Method
3. Verified findings
4. Design decisions
5. Remaining pre-implementation work
6. Sources
7. Unresolved questions

## Summary

The central correction is factual: SOAPwn has one framework root cause in
`HttpWebClientProtocol.GetWebRequest`; WSDL import is the main exploitation
vector, not the root cause. The framework primitive is attacker influence over
the URL entering an HTTP client proxy, followed by non-HTTP `WebRequest`
selection and continued I/O.

Chapter 7 was revised as a design draft. It now keeps insecure dynamic WSDL,
secure guard, and secure architecture as separate profiles. It does not claim
an implemented victim, a working VM--Docker topology, `FileWebRequest`
observation, marker creation, or passing tests.

## Method

- Sources consulted: 6 primary/official sources.
- Date range: OWASP WSTG v4.2 (2020) to SOAPwn disclosure (2025); accessed 2026-07-13.
- Queries/topics: SOAPwn call flow, disclosure, WSDL control surface, .NET importer warning, Compose networking, WSTG v4.2, ZAP SOAP support, Visual Studio licensing.
- Evaluation: whitepaper/blog for researcher claims; Microsoft/Docker/OWASP/ZAP for platform/tool facts; NVD only for CVE record metadata.

## Verified Findings

### Framework taxonomy

```text
Framework root cause
HttpWebClientProtocol.GetWebRequest returns the original generic WebRequest
after an `as HttpWebRequest` narrowing fails.

Framework primitive
Attacker-controlled proxy URL → WebRequest.Create selects a concrete handler
by scheme → non-HTTP request survives → proxy performs I/O.

Main reachability vector
Dynamic WSDL import and generated proxy creation.

Application amplifiers
Method/argument/type/namespace control, reflection, deserialization,
process privilege, writable path.
```

`as` returns `null`; it does not throw `InvalidCastException`. The whitepaper
calls the overall behavior an "invalid cast vulnerability". The chapter labels
the narrower explanation as its own interpretation.

### Exact SOAP file-write sequence

```text
SoapHttpClientProtocol.Invoke
→ GetWebRequest(base.Uri)
→ HttpWebClientProtocol.GetWebRequest
→ WebClientProtocol.GetWebRequest
→ WebRequest.Create(uri)
→ BeforeSerialize
→ GetRequestStream
→ serialize SOAP body and close stream
→ GetWebResponse
→ ReadResponse or response-processing exception
```

For the file path, write and later response exception are sequential, not
alternative outcomes. The whitepaper debugger observes `FileWebRequest`; a
marker plus handler prediction alone cannot prove the actual object type.

### Threat-model decision

| Profile | Input | Security meaning |
|---|---|---|
| Insecure | `wsdlUrl` to isolated attacker helper | True dynamic-WSDL reachability in a contained network |
| Secure guard | `contractId` for hash-pinned closure | Runtime guard experiment; not a universal safe-import claim |
| Secure architecture | service/config only | No runtime WSDL path; final endpoint still protected |

The proposed host-only addresses are a test candidate, not a proven portable
topology. Freeze them only after a health check on the selected hypervisor,
Docker host OS, and Windows VM.

## Design Decisions

- Limit Lab 05 to `SoapHttpClientProtocol`, fixed operation, fixed string
  sentinel, and marker directory. This intentionally does not reproduce
  reflection/deserialization/RCE amplifiers.
- Treat file audit/debugger instrumentation as ground truth. ZAP/Wireshark/
  DevTools are supplemental network/client evidence.
- Require explicit ZAP data-path configuration before claiming it captures
  victim traffic.
- Require contract closure policy, redirect/import limits, size/time limits,
  expected service/port/binding, and `ImportWarnings` rejection for guard.
- Treat repeated runs as a pre-registered smoke/regression convention after
  pilot, not an unsupported scientific threshold.

## Remaining Pre-Implementation Work

1. Choose Windows edition/build, .NET Release value, process host, compiler
   model, hypervisor, Docker host OS, and license path.
2. Implement and pin fixture closure, marker ACL/path, helper images, firewall
   rules, DNS/hosts, and reset procedure.
3. Produce architecture assets: deployment, component, trust-boundary,
   sequence, and class diagrams.
4. Implement the three deployment profiles and their distinct API schemas.
5. Capture actual handler via debugger/instrumentation; do not infer it from
   `WebRequest.Create` prediction.
6. Split CI into Linux helpers, Windows victim unit build, and self-hosted VM
   integration gate.

## Sources

- [SOAPwn whitepaper, Bazydło, Black Hat Europe 2025](https://i.blackhat.com/BH-EU-25/eu-25-Bazydlo-SOAPwn-wp.pdf)
- [watchTowr SOAPwn research post](https://labs.watchtowr.com/soapwn-pwning-net-framework-applications-through-http-client-proxies-and-wsdl/)
- [Microsoft: ServiceDescriptionImporter](https://learn.microsoft.com/en-us/dotnet/api/system.web.services.description.servicedescriptionimporter?view=netframework-4.8.1)
- [NVD: CVE-2025-34392](https://nvd.nist.gov/vuln/detail/CVE-2025-34392)
- [Docker Compose networking](https://docs.docker.com/compose/how-tos/networking/)
- [OWASP WSTG v4.2](https://owasp.org/www-project-web-security-testing-guide/v42/)
- [ZAP SOAP Support](https://www.zaproxy.org/docs/desktop/addons/soap-support/)
- [Visual Studio Community](https://visualstudio.microsoft.com/vs/community/)

## Unresolved Questions

- Which Windows/hypervisor/Docker Desktop combination will be the reference?
- Will the victim use a console host, IIS, Windows service, or self-hosted HTTP?
- Which audit mechanism can observe the actual request type without weakening
  the training boundary?
- Is the selected license/evaluation route approved by the institution?
