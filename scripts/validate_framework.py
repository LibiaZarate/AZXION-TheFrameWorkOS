#!/usr/bin/env python3
"""Validación del framework sin dependencias externas.

No valida solo que los archivos existan: valida que **digan algo**. Un
instalador que declara "válido" una plantilla con placeholders es un control
que aparenta funcionar, y eso es peor que no tenerlo. El framework le exige a
sus instancias `show_not_measurable_when_incomplete`; esta es la misma regla
aplicada al espejo.

Uso:
    python3 scripts/validate_framework.py            # estructura + secretos
    python3 scripts/validate_framework.py --instancia  # además exige config llena
"""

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
    "experimentos/asignacion-deterministica.md",
    "integraciones/contracts/integration.template.yaml",
    "sops/confianza-evidencia.md",
    "sops/limites-de-operacion.md",
    "skills/instalar-sistema-cliente/SKILL.md",
    "skills/diagnosticar-sistema-comercial/SKILL.md",
    "skills/operar-kaizen-comercial/SKILL.md",
    "skills/laboratorio-conversacional-diario/SKILL.md",
    "skills/curacion-de-datos/SKILL.md",
    "skills/arquitecto-comercial/SKILL.md",
    "skills/arte-del-seguimiento/SKILL.md",
    "skills/crear-agente/SKILL.md",
    "agente-base/README.md",
    "agente-base/CONTRATO.md",
    "agente-base/motor/index.js",
    "agente-base/negocio/negocio.yaml",
    "infraestructura/supabase/05-comercial.sql",
    "infraestructura/supabase/06-migracion-comercial-v2.sql",
]

SECRET_PATTERNS = [
    re.compile(r"sk-[A-Za-z0-9_-]{20,}"),
    re.compile(r"ghp_[A-Za-z0-9]{20,}"),
    re.compile(r"AKIA[0-9A-Z]{16}"),
    re.compile(r"eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\."),  # JWT (service_role de Supabase)
    re.compile(r"nc_pat_[A-Za-z0-9]{20,}"),
]

# Cada compuerta declarada en client.config.yaml necesita un artefacto que la
# haga cumplir. Una regla sin ejecutor es una aspiración, no una compuerta.
GATE_ENFORCERS = {
    "minimum_metric_coverage": "metricas/contracts/metric.template.yaml",
    "coverage_evaluated_by_segment": "sops/confianza-evidencia.md",
    "show_not_measurable_when_incomplete": "sops/confianza-evidencia.md",
    "require_control_arm_for_experiments": "experimentos/asignacion-deterministica.md",
    "track_deployment_debt": "sops/limites-de-operacion.md",
    "track_external_blockers": "sops/limites-de-operacion.md",
}

# Invariantes que el esquema comercial debe hacer cumplir por constraint, no por
# convención. Cada uno nació de un incidente real en producción.
SQL_INVARIANTS = {
    "infraestructura/supabase/05-comercial.sql": [
        ("unique (fuente_sistema, fuente_evento_id)", "idempotencia del ledger"),
        ("subject_type", "el evento no depende de que exista una oportunidad"),
        ("evento_valor_con_confianza", "un valor sin confianza declarada no entra"),
        ("compensa_evento_id", "ruta de corrección de un ledger inmutable"),
        ("clave_idempotencia", "la actividad que escribe un cron no se duplica"),
        ("asignacion_experimento", "el brazo de control es reconstruible"),
        ("segmento", "la cobertura se mide por rama, no promediada"),
    ],
}

PLACEHOLDER = re.compile(r"\[[^\]\n]{3,}\]")
CAMPOS_INSTANCIA = ["id:", "name:", "north_star_metric:", "revenue_event:", "operator_role:"]


def revisar_estructura(errores: list[str]) -> None:
    for relative in REQUIRED:
        if not (ROOT / relative).is_file():
            errores.append(f"falta: {relative}")

    for skill in sorted((ROOT / "skills").glob("*/SKILL.md")):
        text = skill.read_text(encoding="utf-8")
        if not text.startswith("---\n") or "\nname:" not in text or "\ndescription:" not in text:
            errores.append(f"frontmatter inválido: {skill.relative_to(ROOT)}")


def revisar_secretos(errores: list[str]) -> None:
    for path in ROOT.rglob("*"):
        if not path.is_file() or ".git" in path.parts or path.name == ".env":
            continue
        try:
            text = path.read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue
        for pattern in SECRET_PATTERNS:
            if pattern.search(text):
                errores.append(f"posible secreto: {path.relative_to(ROOT)}")


def revisar_compuertas(errores: list[str]) -> None:
    config = (ROOT / "client.config.yaml").read_text(encoding="utf-8")
    for gate, enforcer in GATE_ENFORCERS.items():
        if gate not in config:
            errores.append(f"compuerta ausente en client.config.yaml: {gate}")
        elif not (ROOT / enforcer).is_file():
            errores.append(f"compuerta '{gate}' sin artefacto que la haga cumplir: {enforcer}")


def revisar_invariantes_sql(errores: list[str]) -> None:
    for relative, invariantes in SQL_INVARIANTS.items():
        path = ROOT / relative
        if not path.is_file():
            continue
        sql = path.read_text(encoding="utf-8")
        for aguja, motivo in invariantes:
            if aguja not in sql:
                errores.append(f"{relative}: falta '{aguja}' — {motivo}")


def revisar_instancia(errores: list[str]) -> None:
    """Con --instancia: la configuración ya no puede tener plantilla sin llenar."""
    config = (ROOT / "client.config.yaml").read_text(encoding="utf-8")
    for linea in config.splitlines():
        limpia = linea.strip()
        if not any(limpia.startswith(campo) for campo in CAMPOS_INSTANCIA):
            continue
        if PLACEHOLDER.search(limpia):
            errores.append(f"client.config.yaml sin llenar: {limpia}")
    if re.search(r'current_constraint:\s*"?unknown"?', config):
        errores.append("client.config.yaml: current_constraint sigue en 'unknown' — el diagnóstico no se ha hecho")
    # Laboratorio comercial: si está encendido, ningún valor puede quedar en plantilla.
    # Las skills leen TODO lo del negocio de este bloque; un corchete aquí es una
    # etapa, un canal o un aprobador que la IA tendría que adivinar.
    bloque = re.search(r"^laboratorio:\n((?:[ \t].*\n?|\n)*)", config, re.M)
    if bloque and re.search(r"^\s+enabled:\s*true\b", bloque.group(1), re.M):
        for linea in bloque.group(1).splitlines():
            limpia = linea.split("#", 1)[0].strip()
            # Sólo corchetes entre comillas: las listas YAML [a, b] son valores reales.
            if re.search(r'"\[[^\]\n]{3,}\]', limpia):
                errores.append(f"laboratorio sin configurar: {limpia}")
    contratos = list((ROOT / "metricas" / "contracts").glob("*.yaml"))
    if not [c for c in contratos if c.name != "metric.template.yaml"]:
        errores.append("no hay ni un contrato de métrica real: la instancia no puede sostener una decisión")


def main() -> int:
    instancia = "--instancia" in sys.argv
    errores: list[str] = []

    revisar_estructura(errores)
    revisar_secretos(errores)
    revisar_compuertas(errores)
    revisar_invariantes_sql(errores)
    if instancia:
        revisar_instancia(errores)

    if errores:
        print("Framework inválido:")
        for error in errores:
            print(f"- {error}")
        return 1

    modo = "instancia lista para operar" if instancia else "plantilla íntegra"
    print(f"Framework válido ({modo}): {len(REQUIRED)} artefactos · "
          f"{len(GATE_ENFORCERS)} compuertas con ejecutor · "
          f"{sum(len(v) for v in SQL_INVARIANTS.values())} invariantes de esquema.")
    if not instancia:
        print("Nota: esto valida la PLANTILLA. Para una instancia real corre con --instancia.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
