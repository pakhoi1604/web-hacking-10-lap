# observer: captures the proxy's traffic to capture.pcap.
# Runs with `network_mode: "service:proxy"` (see docker-compose.yml) so it shares
# the proxy network namespace and therefore sees EVERY packet the proxy sees,
# including all multiplexed attacker CONNECT streams. A peer container on the
# edge network would only see its own veth traffic (Docker bridge is not a hub),
# so the attacker<->proxy h2c flow would be invisible and CP1 would be empty.
FROM alpine:3.20@sha256:d9e853e87e55526f6b2917df91a2115c36dd7c696a35be12163d44e6e2a4b6bc

RUN apk add --no-cache tcpdump

# Capture on eth0 (the edge interface — pinned via network priority in compose,
# so attacker<->proxy h2c always lands here). NOT `-i any`: on Linux the `any`
# pseudo-device double-captures veth packets, which makes ONE connection look
# like TWO TCP flows in Wireshark and muddies the CP1 multiplexing evidence.
# Port 10000 is the h2c listener. -U flushes each packet so the pcap is readable
# while tcpdump is still running.
ENTRYPOINT ["tcpdump", "-i", "eth0", "-U", "-w", "/out/capture.pcap", "tcp", "port", "10000"]
