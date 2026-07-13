# Research Report: SOAPwn and Chapter 7

**Conducted:** 2026-07-13 11:11 ICT  
**Status:** verified literature/design research; no Lab 05 runtime was assumed.

## Contents

1. Scope
2. Verified findings
3. Chapter implications
4. Proposed lab evidence
5. Sources
6. Unresolved questions

## Scope

Write an evidence-based Chapter 7 for proposed Lab 05. Cover the SOAPwn primitive, its .NET Framework/Windows dependency, a hybrid Windows VM plus Docker helper architecture, safe expected checkpoints, and defense. Do not claim implementation or measured results.

## Methodology

- Sources consulted: 10 public sources; primary vendor documentation, original researcher material, Black Hat whitepaper, NVD, OWASP, Docker Docs.
- Search terms: `ServiceDescriptionImporter untrusted input`, `WebRequest Create file URI FileWebRequest`, `SOAPwn WSDL`, `CVE-2025-34392`, `.NET Framework Windows only`, Docker Compose networking.
- Validation rule: use Microsoft Learn for API/platform semantics; use watchTowr/Black Hat for the exploit chain; use NVD only for the product-specific CVE; do not generalize product RCE to the primitive.

## Verified Findings

### 1. Dynamic WSDL import is a security boundary

Microsoft documents that `ServiceDescriptionImporter` generates client proxy classes from WSDL and explicitly warns not to use it with untrusted input: generated code can access arbitrary URLs or instantiate arbitrary .NET types. This is the strongest direct basis for the chapter.

### 2. The primitive is scheme-driven handler selection

Microsoft documents that `WebRequest.Create` returns `FileWebRequest` for a `file://` URI. `FileWebRequest.GetRequestStream()` provides a stream for writing a file-system resource. watchTowr and the Black Hat whitepaper connect that behavior to a SOAP proxy generated from attacker-controlled WSDL.

### 3. RCE is not the base claim

The base claim is a non-HTTP endpoint/handler and, under the right process permissions, a file side effect. NVD documents a Barracuda product case where missing WSDL URL verification led to arbitrary file write and RCE through webshell upload. That is a product-specific amplifier, not a property of every SOAP client.

### 4. The lab must be hybrid

Microsoft states .NET Framework is Windows-only and the newest release is 4.8.1. A Windows victim is necessary for fidelity. Docker Compose remains appropriate for the WSDL server, benign SOAP service, and observer; it does not make the victim Linux-compatible.

## Chapter Implications

- State that Lab 05 is proposed, not implemented.
- Use marker-file creation in a test-only VM directory as the expected oracle; exclude webshell, real credentials, NTLM relay, and RCE reproduction.
- Separate WSDL download URL validation from generated SOAP endpoint validation.
- Require a benign HTTP(S) control, vulnerable expected path, secure expected path, and negative URI control.
- Record Windows version, .NET Framework release, process identity/ACL, Docker networking, WSDL hash, policy version, timestamp, and correlation ID when implementation begins.

## Proposed Evidence Chain

```text
training WSDL ingested
  -> proxy generated
  -> effective endpoint recorded before invoke
  -> handler/policy decision recorded
  -> test marker appears (in insecure mode only)
  -> secure mode rejects before invoke and marker is absent
```

An exception alone is inconclusive. A marker alone must be correlated with the run and reset before the next run.

## Sources

- [Microsoft: ServiceDescriptionImporter](https://learn.microsoft.com/en-us/dotnet/api/system.web.services.description.servicedescriptionimporter?view=netframework-4.8.1)
- [Microsoft: WebRequest.Create](https://learn.microsoft.com/en-us/dotnet/api/system.net.webrequest.create?view=netframework-4.8.1)
- [Microsoft: FileWebRequest.GetRequestStream](https://learn.microsoft.com/en-us/dotnet/api/system.net.filewebrequest.getrequeststream?view=netframework-4.8.1)
- [Microsoft: .NET Framework on Windows](https://learn.microsoft.com/en-us/dotnet/framework/install/on-windows-and-server)
- [watchTowr SOAPwn research](https://labs.watchtowr.com/soapwn-pwning-net-framework-applications-through-http-client-proxies-and-wsdl/)
- [Black Hat Europe 2025 SOAPwn whitepaper](https://i.blackhat.com/BH-EU-25/eu-25-Bazydlo-SOAPwn-wp.pdf)
- [NVD: CVE-2025-34392](https://nvd.nist.gov/vuln/detail/CVE-2025-34392)
- [OWASP WSTG](https://owasp.org/www-project-web-security-testing-guide/)
- [Docker Compose](https://docs.docker.com/compose/)
- [Docker Compose networking](https://docs.docker.com/compose/how-tos/networking/)

## Actionable Next Steps

1. Implement a Windows-only victim with a fixed test marker directory and no web root write permission.
2. Add Docker helper services and an observer with a documented VM-to-host networking contract.
3. Implement secure endpoint policy before proxy invocation.
4. Run and archive the four proposed scenarios; replace expected results in Chapter 7 only with captured evidence.

## Unresolved Questions

- Which supported Windows VM image and hypervisor will the course standardize?
- Which VM-to-Docker host address and firewall rule work reproducibly in the target classroom?
- Which .NET Framework target and hosting model (console, IIS, or self-hosted) will the victim use?
- Does the exact target runtime produce the marker-side effect under the chosen low-privilege process identity?
