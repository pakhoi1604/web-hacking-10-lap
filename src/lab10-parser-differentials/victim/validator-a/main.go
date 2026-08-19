// Validator A — the policy gateway (INSECURE build).
//
// Role in the parser differential: A parses the raw YAML with Go yaml.v3 and
// enforces the policy "the document must not contain a `parent` key". Because
// Go yaml.v3 leaves a single-bang `!binary` local tag UNDECODED, a witness whose
// key is `? !binary "cGFyZW50"` is seen by A as the harmless key "cGFyZW50" —
// so A allows it. A then forwards the RAW bytes to Executor B, which reparses
// with Ruby Psych (that DOES decode `!binary` -> `parent`). This raw-forward is
// the anti-pattern the lab demonstrates: validate on representation A, execute
// on representation B.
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

const maxBody = 1 << 20 // 1 MiB cap on submitted documents

func executorURL() string {
	if v := os.Getenv("EXECUTOR_URL"); v != "" {
		return v
	}
	return "http://executor-b:9090"
}

func groundTruthEnabled() bool { return os.Getenv("GROUND_TRUTH") == "1" }

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

// topLevelKeys returns the string keys A reconstructs from the document, plus a
// flag for whether the exact string key "parent" is present. This is the naive
// policy check the differential defeats.
func topLevelKeys(raw []byte) (keys []string, hasParent bool, err error) {
	var m map[string]any
	if err = yaml.Unmarshal(raw, &m); err != nil {
		return nil, false, err
	}
	for k := range m {
		keys = append(keys, k)
		if k == "parent" {
			hasParent = true
		}
	}
	return keys, hasParent, nil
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

	_, hasParent, perr := topLevelKeys(raw)
	if perr != nil {
		// A could not parse -> reject; the error is generic (no internals leaked).
		writeJSON(w, http.StatusBadRequest, map[string]string{"result": "INVALID_DOCUMENT"})
		return
	}
	if hasParent {
		writeJSON(w, http.StatusForbidden, map[string]string{"result": "POLICY_DENIED"})
		return
	}

	// INSECURE: forward the raw bytes downstream instead of A's checked structure.
	resp, err := httpClient.Post(executorURL()+"/apply", "application/x-yaml", bytes.NewReader(raw))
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

// handleDebugParse exposes A's ground-truth parse (keys) for CP1/tests ONLY.
// Disabled unless GROUND_TRUTH=1 so it is never part of the attacker oracle.
func handleDebugParse(w http.ResponseWriter, r *http.Request) {
	if !groundTruthEnabled() {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "not found"})
		return
	}
	raw, _ := io.ReadAll(io.LimitReader(r.Body, maxBody))
	keys, hasParent, err := topLevelKeys(raw)
	if err != nil {
		writeJSON(w, http.StatusOK, map[string]any{"parser": "go-yaml.v3", "error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"parser": "go-yaml.v3", "keys": keys, "hasParent": hasParent})
}

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) { w.Write([]byte("ok")) })
	mux.HandleFunc("/submit", handleSubmit)
	mux.HandleFunc("/jobs/", handleJob)
	mux.HandleFunc("/debug/parse", handleDebugParse)

	addr := ":8080"
	log.Printf("validator-a (Go yaml.v3, INSECURE) listening on %s -> executor %s", addr, executorURL())
	log.Fatal(http.ListenAndServe(addr, mux))
}
