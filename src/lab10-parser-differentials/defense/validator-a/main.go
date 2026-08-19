// Validator A — the policy gateway (SECURE / defense build).
//
// Root-cause fix (single source of truth): A parses the YAML exactly once, and
// forwards the STRUCTURE IT VALIDATED as a strict JSON DTO — never the raw bytes.
// Executor B consumes only that DTO, so B has no YAML parser in the request path
// and can no longer decode the `!binary` witness into `parent`. The parser
// differential relation "validate on repr A, execute on repr B" is dissolved:
// there is now one representation, produced by the component that made the
// security decision. The DTO is field-allowlisted, so unknown keys (including the
// undecoded `cGFyZW50`) are dropped rather than smuggled downstream.
package main

import (
	"bytes"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"time"

	"gopkg.in/yaml.v3"
)

const maxBody = 1 << 20

func executorURL() string {
	if v := os.Getenv("EXECUTOR_URL"); v != "" {
		return v
	}
	return "http://executor-b:9090"
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

// dto is the fixed, minimal schema forwarded downstream. Only fields A knows and
// validated are included; `parent` is intentionally absent (policy forbids it).
type dto struct {
	Name     string `json:"name"`
	Settings any    `json:"settings,omitempty"`
}

var httpClient = &http.Client{Timeout: 5 * time.Second}

func handleSubmit(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "POST only"})
		return
	}
	raw, err := io.ReadAll(io.LimitReader(r.Body, maxBody))
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"result": "READ_ERROR"})
		return
	}

	var m map[string]any
	if err := yaml.Unmarshal(raw, &m); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"result": "INVALID_DOCUMENT"})
		return
	}
	if _, ok := m["parent"]; ok {
		writeJSON(w, http.StatusForbidden, map[string]string{"result": "POLICY_DENIED"})
		return
	}

	// SECURE: forward the validated DTO (allowlisted fields), never raw bytes.
	out := dto{}
	if name, ok := m["name"].(string); ok {
		out.Name = name
	}
	if s, ok := m["settings"]; ok {
		out.Settings = s
	}
	payload, _ := json.Marshal(out)
	resp, err := httpClient.Post(executorURL()+"/apply-dto", "application/json", bytes.NewReader(payload))
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"result": "EXECUTOR_UNREACHABLE"})
		return
	}
	defer resp.Body.Close()
	var job map[string]any
	_ = json.NewDecoder(resp.Body).Decode(&job)
	writeJSON(w, http.StatusAccepted, job)
}

func handleJob(w http.ResponseWriter, r *http.Request) {
	id := r.URL.Path[len("/jobs/"):]
	if id == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "missing job id"})
		return
	}
	resp, err := httpClient.Get(executorURL() + "/jobs/" + url.PathEscape(id))
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"result": "EXECUTOR_UNREACHABLE"})
		return
	}
	defer resp.Body.Close()
	var job map[string]any
	_ = json.NewDecoder(resp.Body).Decode(&job)
	writeJSON(w, resp.StatusCode, job)
}

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) { w.Write([]byte("ok")) })
	mux.HandleFunc("/submit", handleSubmit)
	mux.HandleFunc("/jobs/", handleJob)

	addr := ":8080"
	log.Printf("validator-a (Go yaml.v3, SECURE/DTO) listening on %s -> executor %s", addr, executorURL())
	log.Fatal(http.ListenAndServe(addr, mux))
}
