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
// server SETTINGS to learn MAX_CONCURRENT_STREAMS.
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

func (c *Conn) readServerSettings() error {
	c.nc.SetReadDeadline(time.Now().Add(readTimeout))
	for {
		f, err := c.fr.ReadFrame()
		if err != nil {
			return err
		}
		sf, ok := f.(*http2.SettingsFrame)
		if !ok || sf.IsAck() {
			continue
		}
		if v, ok := sf.Value(http2.SettingMaxConcurrentStreams); ok {
			c.maxStreams = v
		}
		return c.fr.WriteSettingsAck()
	}
}

// writeConnect sends a CONNECT HEADERS frame (no END_STREAM: the tunnel stays
// open for DATA). Client streams use odd, increasing IDs.
func (c *Conn) writeConnect(streamID uint32, authority string) error {
	c.hbuf.Reset()
	c.henc.WriteField(hpack.HeaderField{Name: ":method", Value: "CONNECT"})
	c.henc.WriteField(hpack.HeaderField{Name: ":authority", Value: authority})
	return c.fr.WriteHeaders(http2.HeadersFrameParam{
		StreamID:      streamID,
		BlockFragment: c.hbuf.Bytes(),
		EndHeaders:    true,
		EndStream:     false,
	})
}

func (c *Conn) allocID() uint32 {
	id := c.nextID
	c.nextID += 2
	return id
}

// Scan probes the fixed target list in waves of MAX_CONCURRENT_STREAMS so it
// stays within the multiplex ceiling — a clean open/closed table. Each wave
// still opens up to `cap` concurrent CONNECTs (CP1 evidence) over one TCP flow.
// teardown here is labelled "error" because a well-behaved scan should never
// trip the connection-limit branch.
func (c *Conn) Scan(targets []string) []Result {
	max := int(c.maxStreams)
	if max < 1 {
		max = 1
	}
	var out []Result
	for i := 0; i < len(targets); i += max {
		end := i + max
		if end > len(targets) {
			end = len(targets)
		}
		ids := map[uint32]string{}
		for _, t := range targets[i:end] {
			id := c.allocID()
			if err := c.writeConnect(id, t); err != nil {
				out = append(out, Result{t, "error", err.Error()})
				continue
			}
			ids[id] = t
		}
		out = append(out, c.collect(ids, true, "error", "")...)
	}
	return out
}

// Throttle deliberately bursts n > MAX_CONCURRENT_STREAMS CONNECTs at once to
// exercise the third oracle branch. On Envoy v1.34, exceeding the advertised
// cap is treated as a downstream protocol violation: Envoy tears down the whole
// connection (no per-stream RST_STREAM/REFUSED_STREAM, no GOAWAY frame) — so
// ALL streams, even in-cap ones, are lost. The lesson: this is congestion/limit
// back-pressure, NOT per-port "closed"; a scanner must respect the cap read from
// SETTINGS, pipeline within it, and reconnect/retry — never record "closed".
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

// collect reads frames until every pending stream is classified. When freeSlots
// is set (scan), every classified CONNECT stream is RST(CANCEL)'d so its slot is
// released deterministically — a half-closed stream still counts toward
// MAX_CONCURRENT_STREAMS (RFC 7540 §5.1.2), so relying on the proxy to free it
// would let a later wave overshoot the cap. Throttle leaves them (holds slots).
// On connection teardown (read error or GOAWAY) any still-pending streams are
// resolved with teardownStatus/teardownDetail — "error" for scan, "throttled"
// for the burst.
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
		switch fr := f.(type) {
		case *http2.MetaHeadersFrame:
			if fr.PseudoValue("status") == "200" {
				resolve(fr.StreamID, "open", "status 200")
			} else {
				resolve(fr.StreamID, "closed", "status "+fr.PseudoValue("status"))
			}
			// Free the slot for BOTH open and closed during a scan so a later
			// wave never overshoots the cap; a genuine tunnel (throttle/tunnel
			// mode) is left open by not setting freeSlots.
			if freeSlots {
				c.fr.WriteRSTStream(fr.StreamID, http2.ErrCodeCancel)
			}
		case *http2.RSTStreamFrame:
			// Per-stream refusal under load is a "back off & retry" signal, not
			// "closed": REFUSED_STREAM and ENHANCE_YOUR_CALM both mean throttled.
			// Any other reset code means the port itself was refused.
			if fr.ErrCode == http2.ErrCodeRefusedStream || fr.ErrCode == http2.ErrCodeEnhanceYourCalm {
				resolve(fr.StreamID, "throttled", "RST_STREAM "+fr.ErrCode.String())
			} else {
				resolve(fr.StreamID, "closed", "RST_STREAM "+fr.ErrCode.String())
			}
		case *http2.PingFrame:
			if !fr.IsAck() {
				c.fr.WritePing(true, fr.Data)
			}
		case *http2.GoAwayFrame:
			teardown("GOAWAY " + fr.ErrCode.String())
		}
	}
	return out
}

// Tunnel opens one CONNECT, and on :status 200 sends an HTTP/1.1 GET as DATA to
// the internal service, returning the response bytes (which carry the flag).
func (c *Conn) Tunnel(authority string) (string, error) {
	id := c.allocID()
	if err := c.writeConnect(id, authority); err != nil {
		return "", err
	}
	c.nc.SetReadDeadline(time.Now().Add(readTimeout))
	// Wait for the CONNECT response.
	for {
		f, err := c.fr.ReadFrame()
		if err != nil {
			return "", err
		}
		if mh, ok := f.(*http2.MetaHeadersFrame); ok && mh.StreamID == id {
			if mh.PseudoValue("status") != "200" {
				return "", fmt.Errorf("CONNECT failed: status %s", mh.PseudoValue("status"))
			}
			break
		}
		if rst, ok := f.(*http2.RSTStreamFrame); ok && rst.StreamID == id {
			return "", fmt.Errorf("CONNECT reset: %s", rst.ErrCode)
		}
	}
	req := "GET / HTTP/1.1\r\nHost: internal-a\r\nConnection: close\r\n\r\n"
	if err := c.fr.WriteData(id, false, []byte(req)); err != nil {
		return "", err
	}
	// Read the tunneled response.
	var buf bytes.Buffer
	c.nc.SetReadDeadline(time.Now().Add(readTimeout))
	for {
		f, err := c.fr.ReadFrame()
		if err != nil {
			break
		}
		switch fr := f.(type) {
		case *http2.DataFrame:
			if fr.StreamID == id {
				buf.Write(fr.Data())
				if fr.StreamEnded() {
					return buf.String(), nil
				}
			}
		case *http2.RSTStreamFrame:
			if fr.StreamID == id {
				if buf.Len() > 0 {
					return buf.String(), nil
				}
				return "", fmt.Errorf("stream reset: %s", fr.ErrCode)
			}
		case *http2.PingFrame:
			if !fr.IsAck() {
				c.fr.WritePing(true, fr.Data)
			}
		}
	}
	if buf.Len() == 0 {
		return "", fmt.Errorf("no response data")
	}
	return buf.String(), nil
}
