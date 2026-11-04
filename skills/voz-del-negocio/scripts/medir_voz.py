#!/usr/bin/env python3
"""Mide la voz escrita de un negocio a partir de sus propios mensajes.

Entrada: un archivo con UN MENSAJE POR LÍNEA (exportado de Supabase o Zernio,
sólo salientes escritos por una persona) o una carpeta con .txt/.md (una pieza
por archivo). No usa librerías externas, no modifica nada: sólo imprime.

    python3 medir_voz.py mensajes.txt
    python3 medir_voz.py corpus/ --excluir entrevista.txt
    python3 medir_voz.py mensajes.txt --buscar "con gusto" "quedo atento"
"""
import argparse, re, statistics, sys
from collections import Counter
from pathlib import Path

VACIAS = set("""de la que el en y a los se del las un por con no una su para es al lo como
más pero sus le ya o este si porque esta entre cuando muy sin sobre también me hasta hay
donde todo nos uno les ni ese eso esto mi mis te ti tu tus yo él ella qué que ser son fue
era ha han he hace va van voy vas está están estoy estamos tiene tienen tengo hay""".split())

TRATO = {
    "tú": r"\b(tú|tienes|quieres|puedes|sabes|necesitas|te gustaría|contigo|escríbeme|cuéntame)\b",
    "usted": r"\b(usted|ustedes|le gustaría|gusta usted|disculpe|permítame|escríbame)\b",
    "vos": r"\b(vos|tenés|querés|podés|sabés|necesitás|contame|escribime)\b",
}
# Fórmulas que la IA suele meter. Si el negocio da 0, van a la lista de «nunca».
SOSPECHOSAS = ["no obstante", "cabe destacar", "asimismo", "en definitiva", "sin duda",
    "con gusto", "quedo atento", "quedo atenta", "estimado", "estimada", "es un placer",
    "no dudes en", "a tu disposición", "a sus órdenes", "en resumen", "por supuesto",
    "excelente pregunta", "entiendo perfectamente", "te comento que", "me complace"]
EMOJI = re.compile("[\U0001F300-\U0001FAFF☀-➿]")

def pal(t): return re.findall(r"[a-záéíóúüñ0-9]+", t.lower())

def cargar(ruta, excluir):
    p = Path(ruta)
    if p.is_dir():
        piezas = [f.read_text(encoding="utf-8", errors="ignore") for f in sorted(p.iterdir())
                  if f.suffix in (".txt", ".md") and f.name not in excluir and f.name != "README.md"]
    else:
        piezas = [l for l in p.read_text(encoding="utf-8", errors="ignore").splitlines()]
    return [x.strip() for x in piezas if pal(x)]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("ruta"); ap.add_argument("--excluir", nargs="*", default=[])
    ap.add_argument("--buscar", nargs="*", default=[])
    a = ap.parse_args()
    piezas = cargar(a.ruta, set(a.excluir))
    if not piezas: sys.exit("Sin texto para medir.")
    texto = "\n".join(piezas).lower(); P = pal(texto); N = len(P)
    largos = [len(pal(x)) for x in piezas]
    print(f"# Medición · {len(piezas)} piezas · {N} palabras" + ("  ⚠️ muestra chica (< 5.000 palabras)" if N < 5000 else ""))

    print("\n## Ritmo")
    print(f"palabras por pieza: media {statistics.mean(largos):.1f} · mediana {statistics.median(largos)}")
    print(f"piezas de 8 palabras o menos: {100*sum(l<=8 for l in largos)/len(largos):.0f}% · de 40 o más: {100*sum(l>=40 for l in largos)/len(largos):.0f}%")
    print(f"piezas con pregunta: {100*sum('?' in x for x in piezas)/len(piezas):.0f}% · con emoji: {100*sum(bool(EMOJI.search(x)) for x in piezas)/len(piezas):.0f}%")
    print(f"emojis más usados: {' '.join(e for e,_ in Counter(EMOJI.findall(texto)).most_common(8)) or '—'}")
    print(f"¿empieza en mayúscula?: {100*sum(x[:1].isupper() for x in piezas)/len(piezas):.0f}% · ¿termina con punto?: {100*sum(x.rstrip().endswith('.') for x in piezas)/len(piezas):.0f}%")

    print("\n## Trato (por mil palabras)")
    for k, rx in TRATO.items():
        n = len(re.findall(rx, texto)); print(f"{k}: {1000*n/N:.2f}‰ ({n})")

    print("\n## Palabras con contenido (en cuántas piezas aparecen)")
    df = Counter(); [df.update(set(w for w in pal(x) if w not in VACIAS and len(w) > 2)) for x in piezas]
    tf = Counter(w for w in P if w not in VACIAS and len(w) > 2)
    for w, n in tf.most_common(25): print(f"{w}: {1000*n/N:.2f}‰ · en {df[w]} de {len(piezas)}")

    print("\n## Aperturas (primeras 2 palabras)")
    for k, n in Counter(" ".join(pal(x)[:2]) for x in piezas).most_common(10): print(f"«{k}…»: {n}")
    print("\n## Cierres (últimas 3 palabras)")
    for k, n in Counter(" ".join(pal(x)[-3:]) for x in piezas if len(pal(x)) >= 3).most_common(10): print(f"«…{k}»: {n}")

    print("\n## Expresiones sospechosas de IA (0 = va a «nunca»)")
    for e in SOSPECHOSAS + a.buscar:
        n = len(re.findall(r"\b" + re.escape(e.lower()) + r"\b", texto))
        print(f"{'NUNCA ' if n == 0 else ''}«{e}»: {n}" + (f" · {1000*n/N:.2f}‰" if n else ""))

if __name__ == "__main__": main()
