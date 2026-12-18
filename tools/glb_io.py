"""Lecture / écriture de fichiers GLB (glTF binaire) et écriture sans risque.

Partagé par optimize_assets.py et replace_decor_texture.py.
Toutes les écritures passent par un fichier temporaire puis os.replace : si le
script plante ou est interrompu, l'ancien fichier reste intact (jamais de GLB tronqué).
"""
import json
import os
import shutil
import struct
from pathlib import Path

GLB_MAGIC = 0x46546C67
CHUNK_JSON = 0x4E4F534A
CHUNK_BIN = 0x004E4942


def read_glb(path):
    """Renvoie (gltf: dict, bin: bytes)."""
    data = Path(path).read_bytes()
    if len(data) < 12:
        raise ValueError(f"{path} : fichier trop court pour un GLB")
    magic, version, _ = struct.unpack_from("<III", data, 0)
    if magic != GLB_MAGIC or version != 2:
        raise ValueError(f"{path} n'est pas un GLB v2")
    off, gltf, binc = 12, None, b""
    while off + 8 <= len(data):
        length, ctype = struct.unpack_from("<II", data, off)
        chunk = data[off + 8 : off + 8 + length]
        if ctype == CHUNK_JSON:
            gltf = json.loads(chunk)
        elif ctype == CHUNK_BIN:
            binc = chunk
        off += 8 + length
    if gltf is None:
        raise ValueError(f"{path} : pas de chunk JSON")
    return gltf, binc


def glb_bytes(gltf, binc):
    js = json.dumps(gltf, separators=(",", ":")).encode()
    js += b" " * (-len(js) % 4)
    binc = bytes(binc) + b"\0" * (-len(binc) % 4)
    total = 12 + 8 + len(js) + (8 + len(binc) if binc else 0)
    out = struct.pack("<III", GLB_MAGIC, 2, total) + struct.pack("<II", len(js), CHUNK_JSON) + js
    if binc:
        out += struct.pack("<II", len(binc), CHUNK_BIN) + binc
    return out


def write_atomic(path, data):
    """Écrit `data` (bytes) dans `path` via un fichier temporaire."""
    path = Path(path)
    tmp = path.with_name(path.name + ".tmp")
    try:
        tmp.write_bytes(data)
        os.replace(tmp, path)
    finally:
        if tmp.exists():
            tmp.unlink()


def write_glb(path, gltf, binc):
    if not binc:
        gltf.pop("buffers", None)  # pas de chunk BIN : un buffer vide rendrait le GLB invalide
    write_atomic(path, glb_bytes(gltf, binc))


def copy_atomic(src, dst):
    dst = Path(dst)
    tmp = dst.with_name(dst.name + ".tmp")
    try:
        shutil.copyfile(src, tmp)
        os.replace(tmp, dst)
    finally:
        if tmp.exists():
            tmp.unlink()


def backup(path):
    """Copie `path` en `path.bak` (écrase la sauvegarde précédente). Ne fait rien si absent."""
    path = Path(path)
    if path.exists():
        shutil.copy2(path, path.with_name(path.name + ".bak"))
        return path.with_name(path.name + ".bak")
    return None
