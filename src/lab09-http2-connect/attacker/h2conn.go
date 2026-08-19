// lab09 attacker — GIVEN plumbing (do not edit for the exercise).
//
// This file wires the raw HTTP/2 machinery so the exercise can focus on the
// ATTACK logic in attack.go. HPACK header (de)compression and the frame codec
// come from the vendored golang.org/x/net/http2 — you do not implement those.
//
// What lives here (given): the single h2c connection, the client preface, the
// frame read-loop, and connection-level housekeeping (PING replies, GOAWAY /
// teardown, releasing a stream slot). What you implement (attack.go): how a
// CONNECT is built, how streams are numbered, how the oracle classifies a
// response, how a scan respects the stream cap, and how a tunnel moves data.
package main

import (
	"bytes"
	"fmt"
	"io"
	"net"
	"os"
	"time"

	"golang.org/x/net/http2"
	"golang.org/x/net/http2/hpack"
)

var debug = os.Getenv("LAB09_DEBUG") == "1"

// readTimeout bounds every read wave. Open ports answer with :status 200 and
// refused ports answer with a fast RST — both well under this — so a timeout
// means an unexpected hang, not a "closed" port. (Never put a firewall-DROP'd
// port in the lab: it would time out and look like throttling.)
const readTimeout = 8 * time.Second

// Result is one target's oracle classification.
type Result struct {
	Target string
	Status string // open | closed | throttled | error
	Detail string
}

// Conn is a single h2c connection to the proxy. One TCP flow, many streams —
// this is what CP1 proves in the packet capture.
type Conn struct {
	nc         net.Conn
	fr         *http2.Framer
	henc       *hpack.Encoder
	hbuf       bytes.Buffer
	maxStreams uint32
	nextID     uint32
}

// Dial opens the connection, sends the client preface + SETTINGS, and reads the
// server SETTINGS to learn MAX_CONCURRENT_STREAMS (readServerSettings, which you
// implement in attack.go).
func Dial(addr string) (*Conn, error) {
	nc, err := net.DialTimeout("tcp", addr, 5*time.Second)
	if err != nil {
		return nil, err
	}
	if _, err := io.WriteString(nc, http2.ClientPreface); err != nil {
		nc.Close()
		return nil, err
	}
	fr := http2.NewFramer(nc, nc)
	fr.ReadMetaHeaders = hpack.NewDecoder(4096, nil)
	c := &Conn{nc: nc, fr: fr, maxStreams: 100, nextID: 1}
	c.henc = hpack.NewEncoder(&c.hbuf)
	if err := fr.WriteSettings(); err != nil {
		nc.Close()
		return nil, err
	}
	if err := c.readServerSettings(); err != nil {
		nc.Close()
		return nil, err
	}
	return c, nil
}

func (c *Conn) Close() error { return c.nc.Close() }

// collect reads frames until every pending stream is classified. The per-frame
// verdict is delegated to classify() (attack.go); this loop only handles the
// connection-level plumbing: PING replies, GOAWAY / read-error teardown, and —
// when freeSlots is set (scan) — RST(CANCEL)'ing each resolved CONNECT stream so
// its slot is released deterministically. A half-closed stream still counts
// toward MAX_CONCURRENT_STREAMS (RFC 7540 §5.1.2), so relying on the proxy to
// free it would let a later scan wave overshoot the cap. Throttle leaves streams
// open (holds slots). On connection teardown any still-pending streams resolve
// with teardownStatus/teardownDetail — "error" for scan, "throttled" for burst.
func (c *Conn) collect(ids map[uint32]string, freeSlots bool, teardownStatus, teardownDetail string) []Result {
	pending := map[uint32]bool{}
	for id := range ids {
		pending[id] = true
	}
	var out []Result
	resolve := func(id uint32, status, detail string) {
		if !pending[id] {
			return
		}
		delete(pending, id)
		out = append(out, Result{ids[id], status, detail})
	}
	teardown := func(fallback string) {
		detail := teardownDetail
		if detail == "" {
			detail = fallback
		}
		for id := range pending {
			resolve(id, teardownStatus, detail)
		}
	}

	c.nc.SetReadDeadline(time.Now().Add(readTimeout))
	for len(pending) > 0 {
		f, err := c.fr.ReadFrame()
		if err != nil {
			if debug {
				fmt.Fprintf(os.Stderr, "DBG read err: %v\n", err)
			}
			teardown(err.Error())
			break
		}
		if debug {
			fmt.Fprintf(os.Stderr, "DBG frame: %T %+v\n", f, f.Header())
		}
		// Connection-level plumbing stays here; the oracle verdict is classify().
		switch fr := f.(type) {
		case *http2.PingFrame:
			if !fr.IsAck() {
				c.fr.WritePing(true, fr.Data)
			}
			continue
		case *http2.GoAwayFrame:
			teardown("GOAWAY " + fr.ErrCode.String())
			continue
		}
		id, status, detail, ok := classify(f)
		if !ok {
			continue
		}
		resolve(id, status, detail)
		// Free the slot for BOTH open and closed during a scan so a later wave
		// never overshoots the cap; a genuine tunnel (throttle/tunnel mode) is
		// left open by not setting freeSlots. Only a live stream (from a
		// MetaHeaders verdict) needs cancelling — an RST verdict is already gone.
		if freeSlots {
			if _, isHeaders := f.(*http2.MetaHeadersFrame); isHeaders {
				c.fr.WriteRSTStream(id, http2.ErrCodeCancel)
			}
		}
	}
	return out
}
