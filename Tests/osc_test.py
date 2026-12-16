"""Exercise the local HTTP-to-OSC bridge with ephemeral loopback ports."""
import http.client
import json
from pathlib import Path
import socket
import struct
import sys
import threading
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import Start


class OscTests(unittest.TestCase):
    def test_packet_validation(self):
        self.assertEqual(Start.osc_messages([None]*6), [])
        for values in [[1], [0]*7, [True]*6, ["1"]*6, [2]*6, [float("nan")]*6]:
            with self.assertRaises(ValueError):
                Start.osc_messages(values)

    def test_round_trip(self):
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sink, \
             socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sender, \
             Start.ThreadingHTTPServer((Start.HOST, 0), Start.Controller) as server:
            sink.bind((Start.HOST, 0))
            sink.settimeout(2)
            Start.PORT = server.server_port
            Start.ORIGIN = f"http://{Start.HOST}:{Start.PORT}"
            server.html = Start.PAGE.read_bytes()
            server.config = {"port": sink.getsockname()[1], "path": "/osc/test"}
            server.udp = sender
            worker = threading.Thread(target=server.serve_forever, daemon=True)
            worker.start()

            def request(method, route, data=None, origin=Start.ORIGIN):
                c = http.client.HTTPConnection(Start.HOST, Start.PORT, timeout=3)
                try:
                    c.request(method, route, data, {"Content-Type":"application/json", "Origin":origin})
                    response = c.getresponse()
                    return response.status, response.read()
                finally:
                    c.close()

            try:
                self.assertEqual(request("GET", "/Gestalt.html"), (200, server.html))
                self.assertEqual(json.loads(request("GET", "/session")[1]), server.config)
                batch = json.dumps([0, None, .75, None, None, 1])
                self.assertEqual(request("POST", "/osc/test", batch, "https://example.org")[0], 403)
                self.assertEqual(request("POST", "/wrong", batch)[0], 403)
                self.assertEqual(request("POST", "/osc/test", "[true,1,1,1,1,1]")[0], 400)
                self.assertEqual(request("POST", "/osc/test", batch)[0], 204)
                for index, value in [(1, 0), (3, .75), (6, 1)]:
                    self.assertEqual(sink.recv(256), f"/gestalt/{index}".encode() +
                                     bytes(2) + b",f" + bytes(2) + struct.pack(">f", value))
            finally:
                server.shutdown()
                worker.join(3)


if __name__ == "__main__":
    unittest.main()
