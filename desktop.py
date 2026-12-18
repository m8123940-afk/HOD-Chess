# ХОД для Windows: открывает приложение в собственном окне (Edge WebView2, есть в Windows 10/11).
# Сервер работает внутри самой программы — Python и start-local.bat на компьютере не нужны.
import http.server, socketserver, sys, os, threading, socket

def base_dir():
    # при сборке PyInstaller файлы лежат во временной папке sys._MEIPASS
    return getattr(sys, '_MEIPASS', os.path.dirname(os.path.abspath(__file__)))

ROOT = base_dir()

class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
        '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.svg': 'image/svg+xml',
        '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.json': 'application/json', '.css': 'text/css', '.html': 'text/html'}
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def log_message(self, *a): pass

def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0)); return s.getsockname()[1]

def main():
    port = free_port()
    srv = socketserver.ThreadingTCPServer(('127.0.0.1', port), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{port}/'
    try:
        import webview  # pywebview
        webview.create_window('ХОД', url, width=1100, height=760, min_size=(360, 560))
        webview.start()
    except Exception:
        # запасной вариант: открыть в браузере и держать программу запущенной
        import webbrowser, time
        webbrowser.open(url)
        while True: time.sleep(3600)

if __name__ == '__main__':
    main()
