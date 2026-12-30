import functools, http.server, os, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
def make(port=0): return http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(H, directory=root))
if __name__ == '__main__': make(int(sys.argv[1]) if len(sys.argv) > 1 else 8123).serve_forever()
