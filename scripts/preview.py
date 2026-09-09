#!/usr/bin/env python3
"""Local preview only; no build or third-party Python packages required."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from functools import partial
from threading import Timer
import webbrowser
ROOT=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        super().end_headers()
try:
    server=ThreadingHTTPServer(('127.0.0.1',8766),partial(Handler,directory=str(ROOT)))
except OSError:
    print('Preview port 8766 is in use. Close the other preview and run this launcher again.')
    raise SystemExit(1)
url='http://127.0.0.1:8766/'
print('Tara’s Collection preview: '+url+'\nKeep this window open. Press Control+C to stop.')
Timer(0.5,lambda:webbrowser.open(url)).start()
try: server.serve_forever()
except KeyboardInterrupt: pass
finally: server.server_close()
