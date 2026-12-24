# The Velt game server, cross-built for Linux (glibc, x86_64): see build.sh.
# Cloudflare Containers run linux/amd64 (wrangler builds for it). distroless/cc has glibc, libgcc and CA certificates (outbound HTTPS to Trafikverket) and nothing else.
FROM gcr.io/distroless/cc-debian12:nonroot
COPY --chmod=755 bin/elmhood-server /app/elmhood-server
# The road graphs for car traffic, the bus timetable and the games' boards (town/roads.gen.json, town/links.gen.json, town/crossings.json, town/traffic.json, town/areas/*/roads.gen.json, town/buses.json, town/bus-lines/*.json, town/refuse/almhult-*.json, town/areas/*/buses.json, town/tiles/*/games.json, copied by build.sh) and the build's id.
COPY bin/town /app/town
WORKDIR /app
# No spare worker threads. Velt 0.6 starts up to four when a worker seems stuck for 2 ms, which a server held back by its quota always
# does; on one processor they only cost (docs/design/load-test.md). Without them one long piece of work holds up everybody.
# Take this out with Velt 0.7: it has another scheduler, and needs measuring anew.
ENV VELT_RESCUE=0
EXPOSE 8080
ENTRYPOINT ["/app/elmhood-server", "serve", "--host", "0.0.0.0", "--port", "8080", "--town", "/app/town"]
