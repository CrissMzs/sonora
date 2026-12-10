"""Private Nøise Cloudflare container. Only the Worker binding may route here."""
import re
import subprocess
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

MAX_BYTES = 25 * 1024 * 1024
TRACK = re.compile(r"/track/([A-Za-z0-9]{22})")
LOCK = threading.BoundedSemaphore(1)

class Handler(BaseHTTPRequestHandler):
    def respond(self, code, body, content_type="text/plain; charset=utf-8"):
        if isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def do_GET(self):
        if self.path == "/health":
            return self.respond(200, "ok")
        match = TRACK.fullmatch(self.path)
        if not match:
            return self.respond(400, "Invalid track")
        track_id = match.group(1)
        if not LOCK.acquire(blocking=False):
            return self.respond(409, "Busy")
        try:
            with tempfile.TemporaryDirectory(prefix="noise-store-") as folder:
                try:
                    proc = subprocess.run(
                        ["spotdl", "download", "https://open.spotify.com/track/" + track_id,
                         "--format", "mp3", "--bitrate", "128k", "--threads", "1",
                         "--output", "song.{output-ext}"],
                        cwd=folder, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                        timeout=85, check=False,
                    )
                except subprocess.TimeoutExpired:
                    return self.respond(504, "Download timed out")
                except OSError:
                    return self.respond(503, "Downloader unavailable")
                path = Path(folder) / "song.mp3"
                if proc.returncode or not path.is_file() or not 0 < path.stat().st_size <= MAX_BYTES:
                    return self.respond(502, "Download failed")
                self.respond(200, path.read_bytes(), "audio/mpeg")
        finally:
            LOCK.release()

if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", 8765), Handler).serve_forever()
