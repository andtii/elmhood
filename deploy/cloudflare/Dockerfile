# The Velt game server, cross-built for Linux (glibc, x86_64): see build.sh.
# Cloudflare Containers run linux/amd64 (wrangler builds for it). distroless/cc has glibc, libgcc and CA certificates (outbound HTTPS to Trafikverket) and nothing else.
FROM gcr.io/distroless/cc-debian12:nonroot
COPY --chmod=755 bin/elmhood-server /app/elmhood-server
# The road graphs for car traffic, the bus timetable and the games' boards (town/roads.gen.json, town/links.gen.json, town/crossings.json, town/areas/*/roads.gen.json, town/buses.json, town/areas/*/buses.json, town/tiles/*/games.json, copied by build.sh).
COPY bin/town /app/town
WORKDIR /app
EXPOSE 8080
ENTRYPOINT ["/app/elmhood-server", "serve", "--host", "0.0.0.0", "--port", "8080", "--town", "/app/town"]
