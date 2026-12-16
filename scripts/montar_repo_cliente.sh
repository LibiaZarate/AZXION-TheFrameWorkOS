#!/usr/bin/env bash
# Arma el repositorio de un cliente DENTRO de su GitHub, desde las plantillas privadas.
# Uso: scripts/montar_repo_cliente.sh <usuario-github-cliente> <repo> <respuestas.json> [--push]
# - Raíz del repo  = app ZENTRIX (Next.js) → Vercel la detecta sola al hacer Import.
# - cerebro/       = AZXION Framework OS (segundo cerebro del cliente).
# - Los commits van con autor = el cliente (su correo noreply de GitHub), para que
#   el plan gratis de Vercel del cliente acepte publicar lo que sube Libia.
# Nunca copia .env, llaves ni datos de otros clientes.
set -euo pipefail
CLIENTE="${1:?usuario de GitHub del cliente}"; REPO="${2:?nombre del repo}"; RESP="${3:?respuestas.json}"; PUSH="${4:-}"
FRAMEWORK="${FRAMEWORK_DIR:-$HOME/AZXION-TheFrameWorkOS}"; APP="${ZENTRIX_DIR:-$HOME/ZENTRIXAI}"
DEST="${DEST_DIR:-$(mktemp -d)/$REPO}"
[ -f "$RESP" ] || { echo "No existe $RESP"; exit 1; }

# 1) El repo del cliente tiene que existir y Libia tener permiso de escritura
gh api "repos/$CLIENTE/$REPO" --jq '.permissions.push' | grep -q true || { echo "Sin acceso de escritura a $CLIENTE/$REPO (¿aceptaste la invitación?)"; exit 2; }
ID=$(gh api "users/$CLIENTE" --jq .id); NOMBRE=$(gh api "users/$CLIENTE" --jq '.name // .login')
AUTOR_EMAIL="$ID+$CLIENTE@users.noreply.github.com"

# 2) Exportar plantillas (solo lo versionado; nada de node_modules ni .env)
mkdir -p "$DEST/cerebro"
git -C "$APP" fetch -q origin main
git -C "$APP" archive origin/main | tar -x -C "$DEST"
git -C "$FRAMEWORK" archive HEAD | tar -x -C "$DEST/cerebro"
rm -rf "$DEST/cerebro/.github" "$DEST/cerebro/agente-base" "$DEST/.env" "$DEST/.env.local"
# Documentos internos de AZXION sobre el producto: no son del cliente
rm -f "$DEST"/{ALCANCE,BRIEF,MI-PRUEBA,ND1-PRUEBA-DE-PRODUCTO,PRODUCTO,RECORRIDO}.md
mkdir -p "$DEST/cerebro/onboarding"; cp "$RESP" "$DEST/cerebro/onboarding/respuestas-onboarding.json"
# La app arranca con la configuración de PLANTILLA (la del repo es el cliente 0 de AZXION)
for f in datos negocio instancia; do
  [ -f "$DEST/config/$f.plantilla.js" ] && mv "$DEST/config/$f.plantilla.js" "$DEST/config/$f.config.js"
done

# Un cliente, un Supabase: con esto la app rechaza las bases de AZXION y las de otro cliente.
# Sin este archivo el sistema se creería de AZXION, así que si falta no se arma nada.
[ -f "$DEST/config/instancia.config.js" ] && grep -q "tipo: 'cliente', cliente: ''" "$DEST/config/instancia.config.js" \
  || { echo "La app no trae config/instancia.plantilla.js: actualiza ZENTRIX"; exit 3; }
sed -i.bak "s|cliente: ''|cliente: '$CLIENTE/$REPO'|" "$DEST/config/instancia.config.js" && rm -f "$DEST/config/instancia.config.js.bak"

# 3) Entrada única para cualquier IA que abra el repo
cat > "$DEST/CLAUDE.md" <<'MD'
# Mi sistema comercial

Este repositorio es del negocio y vive en sus cuentas. Tiene dos partes:

- `cerebro/` — el segundo cerebro: negocio, arquitectura comercial, reglas y memoria. **Léelo primero: empieza por `cerebro/CLAUDE.md`.**
- La raíz — la app (pipeline, seguimientos, métricas). Su configuración vive en `config/`.
- `agente/negocio/` — lo que sabe el agente que contesta: precios, preguntas, reglas y tono.

Los datos viven en el Supabase de este negocio y en ningún otro (`config/instancia.config.js`).

Antes de cambiar algo, lee `cerebro/CLAUDE.md` y `cerebro/client.config.yaml`. No inventes reglas comerciales: si no está documentado, pregunta.
MD
cp "$DEST/CLAUDE.md" "$DEST/AGENTS.md"

# 4) Commit a nombre del cliente
cd "$DEST"; git init -q -b main
git add -A
GIT_AUTHOR_NAME="$NOMBRE" GIT_AUTHOR_EMAIL="$AUTOR_EMAIL" git commit -qm "Sistema comercial AZXION: app y segundo cerebro"
git remote add origin "https://github.com/$CLIENTE/$REPO.git"
echo "Repo armado en: $DEST"
if [ "$PUSH" = "--push" ]; then git push -q -u origin main && echo "Subido a $CLIENTE/$REPO"; fi
