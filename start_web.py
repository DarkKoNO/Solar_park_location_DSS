#!/usr/bin/env python3
"""IHSI 2027 - Solar park location DSS: serves the web/ folder and opens the app.

Works anywhere with Python 3.8+ (standard library only, nothing to install):
GitHub Codespaces, Linux, macOS, Windows.

    python start_web.py                    # http://localhost:8765/
    python start_web.py "?view=3&lang=cs"  # open with URL options
    python start_web.py --port 9000 --no-browser

In GitHub Codespaces the app starts by itself (.devcontainer/devcontainer.json);
this script prints the forwarded https address to open. Stop the server with Ctrl+C.
"""
import argparse
import functools
import http.server
import os
import socketserver
import sys
import urllib.request
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent / "web"
IN_CODESPACES = bool(os.environ.get("CODESPACES") or os.environ.get("CODESPACE_NAME"))


class Handler(http.server.SimpleHTTPRequestHandler):
    # explicit types: some systems map .js / .mjs wrongly and browsers then refuse ES modules
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".html": "text/html; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".mjs": "text/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".md": "text/markdown; charset=utf-8",
        ".svg": "image/svg+xml",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, fmt, *args):
        if args and str(args[1]) not in ("200", "304"):  # report only problems (404 etc.)
            super().log_message(fmt, *args)


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = False  # a busy port must fail, so the next one is tried


def already_running(port):
    """True if this app is already served on the port (a file only it has answers 200)."""
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/js/model.js", timeout=1) as r:
            return r.status == 200
    except Exception:
        return False


def print_urls(port, query):
    if IN_CODESPACES and os.environ.get("CODESPACE_NAME"):
        domain = os.environ.get("GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN", "app.github.dev")
        print(f"  App:  https://{os.environ['CODESPACE_NAME']}-{port}.{domain}/{query}")
        print(f"        (or: PORTS tab -> port {port} -> globe icon 'Open in Browser')")
    else:
        print(f"  App:  http://localhost:{port}/{query}")
    print("  Views: ?view=1 ... 8, Czech: &lang=cs, local data copy: ?data=local", flush=True)


def main():
    ap = argparse.ArgumentParser(description="Serve the IHSI 2027 web app (folder web/).")
    ap.add_argument("query", nargs="?", default="", help='URL options, e.g. "?view=3&lang=cs"')
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--no-browser", action="store_true", help="do not open a browser")
    args = ap.parse_args()

    if not (ROOT / "index.html").is_file():
        sys.exit(f"web/index.html not found next to this script ({ROOT}).")

    query = args.query
    if query and not query.startswith(("?", "#")):
        query = "?" + query

    # Codespaces forwards the port from inside the container: listen on all interfaces there,
    # elsewhere only on this computer
    host = "0.0.0.0" if IN_CODESPACES else "127.0.0.1"
    handler = functools.partial(Handler, directory=str(ROOT))
    server = None
    if already_running(args.port):
        # e.g. the codespace was reopened and its server still runs: reuse it instead of a second one
        print(f"\n  The app already runs on port {args.port}.")
        print_urls(args.port, query)
        if not args.no_browser and not IN_CODESPACES:
            webbrowser.open(f"http://localhost:{args.port}/{query}")
        return
    for port in range(args.port, args.port + 20):
        try:
            server = Server((host, port), handler)
            break
        except OSError:
            continue
    if server is None:
        sys.exit(f"No free port in {args.port}..{args.port + 19}.")

    print("\n  IHSI 2027 - Solar park location DSS")
    print_urls(port, query)
    print("  Stop the server: Ctrl+C\n", flush=True)

    if not args.no_browser and not IN_CODESPACES:
        webbrowser.open(f"http://localhost:{port}/{query}")

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
