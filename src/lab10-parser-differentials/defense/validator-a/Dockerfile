# Validator A — Go yaml.v3 (SECURE / defense build). Parse-once -> JSON DTO. Multi-stage.
FROM golang:1.23-bookworm@sha256:167053a2bb901972bf2c1611f8f52c44d5fe7e762e5cab213708d82c421614db AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY main.go ./
RUN CGO_ENABLED=0 go build -trimpath -o /out/validator-a .

FROM gcr.io/distroless/static-debian12:nonroot@sha256:f5b485ea962d9bd1186b2f6b3a061191539b905b82ec395de78cbfae51f20e35
COPY --from=build /out/validator-a /validator-a
EXPOSE 8080
USER nonroot:nonroot
ENTRYPOINT ["/validator-a"]
