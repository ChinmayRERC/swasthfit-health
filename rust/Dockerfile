# Multi-stage build: compile the Leptos frontend (wasm) and the Axum server,
# then ship only the server binary and static files.
FROM rust:1-bookworm AS build
RUN rustup target add wasm32-unknown-unknown \
 && curl -sSL https://github.com/trunk-rs/trunk/releases/download/v0.22.2/trunk-x86_64-unknown-linux-gnu.tar.gz | tar xz -C /usr/local/bin
WORKDIR /app
COPY . .
RUN cd frontend && trunk build --release \
 && find dist -type f \( -name '*.wasm' -o -name '*.js' -o -name '*.css' -o -name '*.html' \) -exec gzip -9 -k {} \;
RUN cargo build --release -p server

FROM debian:bookworm-slim
RUN useradd --system --uid 10001 app
WORKDIR /app
COPY --from=build /app/target/release/chinnu-server /app/chinnu-server
COPY --from=build /app/frontend/dist /app/dist
ENV DIST_DIR=/app/dist PORT=10000 RUST_LOG=info
USER app
EXPOSE 10000
CMD ["/app/chinnu-server"]
