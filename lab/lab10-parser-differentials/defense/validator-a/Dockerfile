# Validator A — Go yaml.v3 (SECURE / defense build). Parse-once -> JSON DTO. Multi-stage.
FROM golang:1.23-bookworm AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY main.go ./
RUN CGO_ENABLED=0 go build -trimpath -o /out/validator-a .

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/validator-a /validator-a
EXPOSE 8080
USER nonroot:nonroot
ENTRYPOINT ["/validator-a"]
