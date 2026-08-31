#!/usr/bin/env python3
"""Validación estructural mínima del framework sin dependencias externas."""

from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]

REQUIRED = [
    "README.md",
    "CLAUDE.md",
    "client.config.yaml",
    ".env.example",
    "onboarding/descubrimiento-sistemico.md",
    "dominios/comercial/eventos.md",
    "metricas/contracts/metric.template.yaml",
    "experimentos/experiment.template.yaml",
    "integraciones/contracts/integration.template.yaml",
    "skills/instalar-sistema-cliente/SKILL.md",
    "skills/diagnosticar-sistema-comercial/SKILL.md",
    "skills/operar-kaizen-comercial/SKILL.md",
    "infraestructura/supabase/05-comercial.sql",
]

SECRET_PATTERNS = [
    re.compile(r"sk-[A-Za-z0-9_-]{20,}"),
    re.compile(r"ghp_[A-Za-z0-9]{20,}"),
    re.compile(r"AKIA[0-9A-Z]{16}"),
]


def main() -> int:
    errors: list[str] = []
    for relative in REQUIRED:
        if not (ROOT / relative).is_file():
            errors.append(f"falta: {relative}")

    for skill in (ROOT / "skills").glob("*/SKILL.md"):
        text = skill.read_text(encoding="utf-8")
        if not text.startswith("---\n") or "\nname:" not in text or "\ndescription:" not in text:
            errors.append(f"frontmatter inválido: {skill.relative_to(ROOT)}")

    for path in ROOT.rglob("*"):
        if not path.is_file() or ".git" in path.parts or path.name == ".env":
            continue
        try:
            text = path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue
        for pattern in SECRET_PATTERNS:
            if pattern.search(text):
                errors.append(f"posible secreto: {path.relative_to(ROOT)}")

    if errors:
        print("Framework inválido:")
        for error in errors:
            print(f"- {error}")
        return 1

    print(f"Framework válido: {len(REQUIRED)} artefactos y skills con frontmatter.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
