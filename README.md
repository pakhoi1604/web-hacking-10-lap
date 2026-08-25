# Web Hacking Lab Suite

## Warning
This repository contains intentionally vulnerable services for educational purposes.
Running these labs without proper isolation may expose your machine to security risks.

Use only in local, isolated environments (localhost or private Docker network).
Do not deploy these vulnerable services to the public Internet.

## Running the labs (Windows & Linux)

Each implemented lab under `src/lab01-*`…`src/lab10-*` ships a matching pair of
launchers with the **same docker-compose lifecycle command surface**. Lab 05 is
an extension-profile design and does not yet provide a complete victim runtime.

- **Linux / macOS / WSL:** `./script.sh <command>`
- **Windows:** `pwsh -ExecutionPolicy Bypass -File .\script.ps1 <command>`
  (if the script was downloaded/zipped, run `Unblock-File .\script.ps1` once first)

Unified commands (run from inside a lab directory, e.g. `src/lab03-redirect-loop`):

| Command | Action |
|---------|--------|
| `up`      | build + start the insecure stack (detached) |
| `down`    | stop and remove the stack |
| `reset`   | wipe volumes and rebuild from scratch |
| `logs`    | follow container logs |
| `config`  | validate the resolved compose file |
| `secure`  | bring up the patched/defense stack |
| `secure-strict` | lab09 only — stricter defense posture |

Examples:

```sh
# Linux
cd src/lab03-redirect-loop && ./script.sh up        # vulnerable stack
./script.sh secure                                  # patched stack

# Windows (PowerShell)
cd src\lab03-redirect-loop
pwsh -ExecutionPolicy Bypass -File .\script.ps1 up
pwsh -ExecutionPolicy Bypass -File .\script.ps1 secure
```

**Requirements:** Docker Desktop (Windows) or Docker Engine (Linux). Nothing else —
bash and Windows PowerShell 5.1 are built in.

**Exploit & grading commands** (`cp1`/`cp2`/`cp3`, `run`, `regression`, `test`, …)
are lab-specific and remain in `script.sh` only — run them under bash/WSL. See each
lab's `guide.md` and `docs/`.

## Creating a student lab

Use [`src/lab-template`](src/lab-template/README.md). The template standardizes
the safety, command, paired-regression, evidence and documentation contracts while
allowing application, browser, proxy, multi-parser and external-platform topologies.

## Copyright
Copyright (c) 2026 Khoi.

All lab reports, vulnerable/defensive service source code, Docker configurations,
and lab guides in this repository are part of a research and training project.

## License
This project is licensed under MIT with an additional non-commercial educational-use clause.

- Full text: LICENSE
- Conduct and ethics policy: CODE_OF_CONDUCT.md

## Ethical Use
- Practice only in authorized environments.
- Do not use lab techniques against real-world systems without explicit written permission.
- Prioritize analysis, detection, and remediation over offensive misuse.

## Disclaimer
This project is provided "as is" for education and research.
The author is not responsible for misuse, damages, or legal consequences resulting
from actions outside authorized lab environments.
