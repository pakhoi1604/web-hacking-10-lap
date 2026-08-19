# attacker: builds the controlled-capability h2c CONNECT client (pinned images,
# vendored deps -> hermetic, reproducible build with no network in the builder).
FROM golang:1.26-alpine@sha256:0178a641fbb4858c5f1b48e34bdaabe0350a330a1b1149aabd498d0699ff5fb2 AS build
WORKDIR /src
COPY go.mod go.sum ./
COPY vendor ./vendor
COPY *.go ./
# Two binaries from one source: `client` is the student build (attack.go, which
# panics at any unfinished block); `client-solution` is the reference build
# (attack_solution.go, `-tags solution`) used by the grader and for comparison.
RUN CGO_ENABLED=0 GOFLAGS=-mod=vendor go build -trimpath -o /out/client . \
 && CGO_ENABLED=0 GOFLAGS=-mod=vendor go build -tags solution -trimpath -o /out/client-solution .

FROM alpine:3.20@sha256:d9e853e87e55526f6b2917df91a2115c36dd7c696a35be12163d44e6e2a4b6bc
WORKDIR /app
# curl: CP2 isolation check. ttyd: browser terminal for students. tshark: read
# capture.pcap in-terminal (replaces host GUI Wireshark for CP1).
RUN apk add --no-cache curl ttyd tshark
COPY --from=build /out/client /usr/local/bin/client
COPY --from=build /out/client-solution /usr/local/bin/client-solution
COPY targets.txt ./targets.txt
# ttyd serves an interactive shell so students run client/curl/tshark from a
# browser. It binds 0.0.0.0:7681 INSIDE the container; the host only sees it via
# the loopback-only publish in docker-compose.yml (127.0.0.1:7681). -W makes the
# shell writable (accepts keystrokes). No docker socket -> shell stays inside
# this container. Running ttyd in the foreground also keeps the container up.
EXPOSE 7681
CMD ["ttyd", "-p", "7681", "-i", "0.0.0.0", "-W", "sh"]
