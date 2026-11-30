"""Lecture à distance de l'export public WCA (zip TSV de ~400 Mo) via des
requêtes HTTP Range : on ne télécharge que les tables utiles."""
import io
import json
import urllib.request
import zipfile

EXPORT_META = "https://www.worldcubeassociation.org/api/v0/export/public"
UA = {"User-Agent": "speedcubing-rewind-data-build"}


class RangeFile(io.RawIOBase):
    """Fichier en lecture seule adossé à des requêtes Range, avec un tampon."""

    def __init__(self, url: str, block: int = 1 << 20):
        self.url, self.block, self.pos = url, block, 0
        req = urllib.request.Request(url, method="HEAD", headers=UA)
        with urllib.request.urlopen(req) as r:
            self.size = int(r.headers["Content-Length"])
        self.buf_start, self.buf = 0, b""

    def seekable(self):
        return True

    def readable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, offset, whence=io.SEEK_SET):
        base = {io.SEEK_SET: 0, io.SEEK_CUR: self.pos, io.SEEK_END: self.size}[whence]
        self.pos = base + offset
        return self.pos

    def _fetch(self, start: int, end: int) -> bytes:
        req = urllib.request.Request(self.url, headers={**UA, "Range": f"bytes={start}-{end - 1}"})
        with urllib.request.urlopen(req) as r:
            return r.read()

    def read(self, n=-1):
        if n is None or n < 0:
            n = self.size - self.pos
        n = min(n, self.size - self.pos)
        if n <= 0:
            return b""
        if not (self.buf_start <= self.pos and self.pos + n <= self.buf_start + len(self.buf)):
            end = min(self.size, self.pos + max(n, self.block))
            self.buf_start, self.buf = self.pos, self._fetch(self.pos, end)
        off = self.pos - self.buf_start
        out = self.buf[off:off + n]
        self.pos += len(out)
        return out

    def readinto(self, b):
        data = self.read(len(b))
        b[: len(data)] = data
        return len(data)


def open_export() -> tuple[zipfile.ZipFile, str]:
    with urllib.request.urlopen(urllib.request.Request(EXPORT_META, headers=UA)) as r:
        meta = json.load(r)
    # Suit la redirection vers le fichier daté sur exports.worldcubeassociation.org.
    with urllib.request.urlopen(urllib.request.Request(meta["tsv_url"], method="HEAD", headers=UA)) as r:
        final = r.url
    return zipfile.ZipFile(io.BufferedReader(RangeFile(final), buffer_size=1 << 20)), meta["export_date"]


def read_tsv(z: zipfile.ZipFile, name: str):
    with z.open(name) as f:
        text = io.TextIOWrapper(f, encoding="utf-8", newline="")
        header = text.readline().rstrip("\n").split("\t")
        for line in text:
            yield dict(zip(header, line.rstrip("\n").split("\t")))
