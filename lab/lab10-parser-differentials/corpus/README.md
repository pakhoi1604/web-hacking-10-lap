# Corpus — parser-differential witnesses

Four structurally-valid-or-deliberately-invalid YAML inputs. Each drives one
branch of the oracle. Roles (set by the reproducibility spike, see
`../reproducibility.md`): **Validator A = Go `yaml.v3`**, **Executor B = Ruby `Psych`**.

| File | What it is | A (Go) | B (Ruby) | Oracle result |
|------|-----------|--------|----------|---------------|
| `benign.yaml`  | normal doc, no `parent` | allow | no parent | `DEFAULT_APPLIED` (202, profile `default`) |
| `explicit.yaml`| literal `parent:` key | **sees `parent`** | — | `POLICY_DENIED` (403) |
| `tagged.yaml`  | `? !binary "cGFyZW50"` key | **blind** (key stays `cGFyZW50`) | **decodes → `parent`** | `PARENT_APPLIED` (202, profile `import-demo`) |
| `invalid.yaml` | malformed YAML | parse error | — | `INVALID_DOCUMENT` (400) |

`tagged.yaml` is the witness for the invariant `parent ∉ keys(P_A) ∧ parent ∈ keys(P_B)`.
It is a single example, not a general exploit. Blocking the `!binary` tag alone
would be symptom-hiding — it does not prove the two parsers agree on all inputs.
