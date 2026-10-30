#!/usr/bin/env python3
"""Local static server for development.

Python's default MIME lookup can return text/plain for .js files on Windows,
which makes browsers reject ES Modules. This server pins the few MIME types the
project needs and serves only the project directory.
"""

from __future__ import annotations

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent


class StaticHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".html": "text/html; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".mjs": "text/javascript; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".svg": "image/svg+xml; charset=utf-8",
        ".svgz": "image/svg+xml",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".webp": "image/webp",
        ".ico": "image/x-icon",
        ".woff2": "font/woff2",
    }

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Serve the study task app locally.")
    parser.add_argument("--port", type=int, default=8080, help="Port to listen on")
    parser.add_argument(
        "--bind",
        default="127.0.0.1",
        help="Address to bind (use 127.0.0.1 for local-only access)",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    handler = partial(StaticHandler, directory=str(ROOT))
    server = ThreadingHTTPServer((args.bind, args.port), handler)
    host, port = server.server_address[:2]

    print(f"Serving {ROOT}")
    print(f"Open http://{host}:{port}/")
    print("Press Ctrl+C to stop.")

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping server...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
