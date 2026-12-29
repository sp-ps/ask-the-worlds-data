#!/usr/bin/env python3
"""Runs tests/ui.html against live data in headless Chrome, its five parts side by side."""
import subprocess, sys, tempfile, threading, time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent.parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PARTS, LIMIT = ("1", "2", "3", "4", "5"), 50
reports, ended, done = {}, set(), threading.Event()


class Handler(SimpleHTTPRequestHandler):
    def do_POST(self):
        body = self.rfile.read(int(self.headers["Content-Length"])).decode()
        self.send_response(204)
        self.end_headers()
        query = parse_qs(urlparse(self.path).query)
        part = query["part"][0]
        if len(body) >= len(reports.get(part, "")):
            reports[part] = body
        if "end" in query:
            ended.add(part)
        if len(ended) == len(PARTS):
            done.set()

    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
start = time.time()
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) if sys.version_info >= (3, 10) else tempfile.TemporaryDirectory() as tmp:
    browsers = [subprocess.Popen([CHROME, "--headless=new", "--disable-gpu", "--no-first-run", f"--user-data-dir={tmp}/{p}",
                                  "--window-size=1200,1500", "--remote-debugging-port=0",
                                  f"http://127.0.0.1:{server.server_port}/tests/ui.html?part={p}"],
                                 stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) for p in PARTS]
    done.wait(LIMIT)
    for b in browsers:
        b.terminate()
    for b in browsers:
        b.wait()
    time.sleep(1)
for p in PARTS:
    print(f"== part {p}\n{reports.get(p, '')}" + ("" if p in ended else f"\nFAIL  stopped here, not finished after {LIMIT} seconds"))
lines = [x for r in reports.values() for x in r.splitlines()]
bad = sum(x.startswith("FAIL") for x in lines) + len(PARTS) - len(ended)
print(f"{len(lines) - sum(x.startswith('FAIL') for x in lines)} passed, {bad} failed in {time.time() - start:.0f}s")
sys.exit(1 if bad else 0)
