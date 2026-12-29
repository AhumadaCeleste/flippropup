"""Arma web/lib/datos/calles-cordoba.json: el trazado de las calles de Córdoba capital, para buscar por cuadrante.

Fuente: cuadras de Georef / INDEC (datos.gob.ar, CC-BY 4.0). Se corre a mano solo para actualizar las calles:
    curl -s https://infra.datos.gob.ar/georef/cuadras.ndjson | python scraper/calles.py
Cada tramo queda como enteros [lat, lng, Δlat, Δlng, …] en cienmilésimos de grado (≈ 1 m).
"""
import json
import re
import sys
from pathlib import Path

SIN_NOMBRE = re.compile(r"\bS ?N\b|^(COLECTORA|CALLE PUBLICA)\b")
calles = {}
for linea in sys.stdin:
    if '"departamento":{"id":"14014"' not in linea:
        continue
    d = json.loads(linea)
    nombre = d["calle"]["nombre"]
    if SIN_NOMBRE.search(nombre):
        continue
    for tramo in d["geometria"]["coordinates"]:
        pts = [(round(y * 1e5), round(x * 1e5)) for x, y in tramo]
        fila = list(pts[0])
        for (a, b), (c, e) in zip(pts, pts[1:]):
            fila += [c - a, e - b]
        calles.setdefault(nombre, []).append(fila)
salida = Path(__file__).parent.parent / "web/lib/datos/calles-cordoba.json"
salida.parent.mkdir(exist_ok=True)
salida.write_text(json.dumps(dict(sorted(calles.items())), separators=(",", ":")))
print(len(calles), "calles ·", salida.stat().st_size // 1024, "KB")
