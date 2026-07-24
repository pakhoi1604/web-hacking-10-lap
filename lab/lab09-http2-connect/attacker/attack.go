//go:build !solution

// lab09 attacker — ATTACK logic (the file YOU complete).
//
// These are the six blocks that carry the HTTP/2 CONNECT technique. The plumbing
// (socket, preface, frame codec, PING/GOAWAY handling) is given in h2conn.go;
// here is where the actual attack lives. Each `panic("TODO(cpN): ...")` marks a
// block you implement — replace it with real code. The hints tell you which
// frames/fields to use; the full answers are in docs/CP1.md, CP2.md, CP2b.md.
//
// Throttle() below is left COMPLETE as a worked example: study how it numbers
// streams (allocID), opens tunnels (writeConnect) and reads verdicts (collect),
// then write Scan() and Tunnel() the same way.
//
// Build model: this file is compiled by default (`go build` -> `client`). The
// reference answer is attack_solution.go behind `-tags solution` (-> the
// `client-solution` binary); the two never compile together. So `client` panics
// until you finish these blocks; `client-solution` always works for comparison.
package main

import (
	"fmt"

	"golang.org/x/net/http2"
	// As you implement the blocks you will also need some of these — add them to
	// this import list when you use them (Go errors on unused imports):
	//   "bytes"
	//   "time"
	//   "golang.org/x/net/http2/hpack"
)

// readServerSettings reads frames until the server's SETTINGS arrives, records
// its MAX_CONCURRENT_STREAMS into c.maxStreams, and acknowledges. Knowing this
// cap up front is what lets the scan stay within the multiplex ceiling.
//
// HINT: loop c.fr.ReadFrame(); skip anything that is not a *http2.SettingsFrame
// (and skip SETTINGS ACKs). Read http2.SettingMaxConcurrentStreams via
// sf.Value(...). Don't forget to send c.fr.WriteSettingsAck(). See docs/CP1.md.
func (c *Conn) readServerSettings() error {
	panic("TODO(cp1): implement readServerSettings — see docs/CP1.md")
}

// allocID returns the next client-initiated stream id.
//
// HINT: HTTP/2 client streams use ODD, increasing ids (1, 3, 5, …). Return the
// current c.nextID, then advance it by 2. See docs/CP1.md.
func (c *Conn) allocID() uint32 {
	panic("TODO(cp1): implement allocID — see docs/CP1.md")
}

// writeConnect sends a CONNECT HEADERS frame opening a tunnel to authority
// (host:port). The tunnel must stay open so DATA can follow.
//
// HINT: build the header block with c.henc into c.hbuf (reset it first): pseudo-
// headers :method=CONNECT and :authority=<authority>. Then c.fr.WriteHeaders
// with EndHeaders=true and EndStream=FALSE (END_STREAM would close the tunnel
// before you can send DATA). See docs/CP1.md.
func (c *Conn) writeConnect(streamID uint32, authority string) error {
	panic("TODO(cp1): implement writeConnect — see docs/CP1.md")
}

// classify maps one response frame to an oracle verdict for its stream. Return
// ok=false when the frame does not resolve a stream (the read-loop skips it).
//
//   :status 200                            -> open      (tunnel established)
//   :status != 200                         -> closed    (proxy could not connect)
//   RST REFUSED_STREAM / ENHANCE_YOUR_CALM -> throttled (back off & retry)
//   RST any other code                     -> closed    (port itself refused)
//
// HINT: type-switch on f. *http2.MetaHeadersFrame carries the CONNECT response
// (fr.PseudoValue("status"), fr.StreamID). *http2.RSTStreamFrame carries a reset
// (fr.ErrCode, compare to http2.ErrCodeRefusedStream / ErrCodeEnhanceYourCalm).
// See docs/CP2b.md.
func classify(f http2.Frame) (streamID uint32, status, detail string, ok bool) {
	panic("TODO(cp2b): implement classify — see docs/CP2b.md")
}

// Scan probes the fixed target list, opening several concurrent CONNECTs over
// the ONE connection (this is the CP1 multiplexing evidence) while staying within
// MAX_CONCURRENT_STREAMS so the open/closed table is clean.
//
// HINT: iterate targets in waves of size c.maxStreams. In each wave, allocID() +
// writeConnect() every target into an ids map[uint32]string, then call
// c.collect(ids, true, "error", "") and append the results. Passing freeSlots=
// true makes collect RST each classified stream so the next wave does not
// overshoot the cap (a half-closed stream still counts — RFC 7540 §5.1.2). Model
// it on Throttle() below. See docs/CP1.md and docs/CP2b.md.
func (c *Conn) Scan(targets []string) []Result {
	panic("TODO(cp1): implement Scan — see docs/CP1.md")
}

// Throttle is COMPLETE — a worked example. It deliberately bursts
// n > MAX_CONCURRENT_STREAMS CONNECTs at once to exercise the third oracle
// branch. On Envoy v1.34, exceeding the advertised cap is a downstream protocol
// violation: Envoy tears down the whole connection (no per-stream RST_STREAM, no
// GOAWAY) — so ALL streams are lost. The lesson: this is limit back-pressure,
// NOT per-port "closed"; a scanner must respect the cap and reconnect/retry.
// Note freeSlots=false here: a burst holds its slots on purpose.
func (c *Conn) Throttle(authority string, n int) []Result {
	ids := map[uint32]string{}
	for i := 0; i < n; i++ {
		id := c.allocID()
		if err := c.writeConnect(id, authority); err != nil {
			continue
		}
		ids[id] = authority
	}
	detail := fmt.Sprintf("connection torn down: exceeded MAX_CONCURRENT_STREAMS=%d (respect cap & retry; NOT closed)", c.maxStreams)
	return c.collect(ids, false, "throttled", detail)
}

// Tunnel opens one CONNECT and, on :status 200, sends an HTTP/1.1 GET as DATA to
// the internal service, returning the response bytes (which carry the flag).
//
// HINT: allocID() + writeConnect(); read frames until the *http2.MetaHeadersFrame
// for THIS stream id — its :status must be "200" (else the CONNECT failed). Then
// c.fr.WriteData(id, false, []byte("GET / HTTP/1.1\r\nHost: internal-a\r\n"+
// "Connection: close\r\n\r\n")). Finally read *http2.DataFrame frames for this
// id, appending fr.Data() until fr.StreamEnded(). Reply to PINGs while you wait.
// See docs/CP2.md.
func (c *Conn) Tunnel(authority string) (string, error) {
	panic("TODO(cp2): implement Tunnel — see docs/CP2.md")
}
