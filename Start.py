"""Run Gestalt on loopback with optional local OSC output. Python 3.9+."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import math
from pathlib import Path
import secrets
import socket
import struct
import webbrowser

HOST = "127.0.0.1"
PORT = 47963
ORIGIN = f"http://{HOST}:{PORT}"
PAGE = Path(__file__).with_name("Gestalt.html")


def osc_messages(values):
    """Build a full batch before sending anything. None means no control."""
    if not isinstance(values, list) or len(values) != 6:
        raise ValueError("Six controls required")
    messages = []
    for lane, value in enumerate(values, 1):
        if value is None:
            continue
        if type(value) not in (int, float) or not 0 <= value <= 1 or not math.isfinite(value):
            raise ValueError("Invalid normalized value")
        address = f"/gestalt/{lane}".encode("ascii")
        padded = address + bytes(4 - len(address) % 4)
        messages.append(padded + b",f\0\0" + struct.pack(">f", value))
    return messages


class Controller(BaseHTTPRequestHandler):
    def reply(self, data, kind):
        self.send_response(200)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.headers.get("Host") != f"{HOST}:{PORT}":
            return self.send_error(403)
        if self.path in ("/", "/Gestalt.html"):
            return self.reply(self.server.html, "text/html; charset=utf-8")
        if self.path == "/session":
            return self.reply(json.dumps(self.server.config).encode(), "application/json")
        self.send_error(404)

    def do_POST(self):
        if (self.headers.get("Host") != f"{HOST}:{PORT}"
                or self.headers.get("Origin") != ORIGIN
                or self.headers.get("Content-Type") != "application/json"
                or self.path != self.server.config["path"]):
            return self.send_error(403)
        try:
            count = int(self.headers.get("Content-Length", 0))
            if not 0 < count <= 256:
                return self.send_error(400)
            packets = osc_messages(json.loads(self.rfile.read(count)))
        except (ValueError, OverflowError, RecursionError):
            return self.send_error(400)
        for packet in packets:
            self.server.udp.sendto(packet, (HOST, self.server.config["port"]))
        self.send_response(204)
        self.end_headers()

    def log_message(self, *args):
        pass  # Do not print per-frame requests or the session token.


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--osc-port", type=int, default=9000)
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    if not 1024 <= args.osc_port <= 65535:
        parser.error("OSC port must be 1024–65535")
    with ThreadingHTTPServer((HOST, PORT), Controller) as server, socket.socket(
            socket.AF_INET, socket.SOCK_DGRAM) as udp:
        server.html = PAGE.read_bytes()
        server.config = {"port": args.osc_port, "path": "/osc/" + secrets.token_hex(16)}
        server.udp = udp
        print(f"Open {ORIGIN}/Gestalt.html in Chrome or Edge. Ctrl+C stops the server.")
        if not args.no_browser:
            webbrowser.open(ORIGIN + "/Gestalt.html")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
