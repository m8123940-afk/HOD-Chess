# Локальный сервер ХОД с правильными MIME-типами (на Windows стандартный сервер отдаёт .js как text/plain)
import http.server, socketserver, sys, os, webbrowser, threading
os.chdir(os.path.dirname(os.path.abspath(__file__)))
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
        '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.svg': 'image/svg+xml',
        '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.json': 'application/json', '.css': 'text/css', '.html': 'text/html'}
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def log_message(self, *a): pass
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
socketserver.TCPServer.allow_reuse_address = True
with socketserver.ThreadingTCPServer(('127.0.0.1', port), H) as s:
    url = f'http://localhost:{port}/'
    print('HOD is running at', url, '- close this window to stop.')
    threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    s.serve_forever()
