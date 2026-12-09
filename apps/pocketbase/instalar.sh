#!/usr/bin/env bash
# Instala PocketBase (la base de datos de proyectoaira.com) en un VPS con Ubuntu.
# Pide solo 2 datos (dirección y correo), arma todo y al final imprime los valores
# que hay que copiar en Hostinger. Se puede volver a correr sin romper nada.
set -euo pipefail

[ "$(id -u)" -eq 0 ] || { echo "Corré este script como administrador (con sudo)."; exit 1; }

ask() { local v; read -r -p "$1" v </dev/tty; echo "$v"; }

DOMAIN="$(ask 'Dirección de la base de datos [db.proyectoaira.com]: ')"
DOMAIN="${DOMAIN:-db.proyectoaira.com}"

APP_DIR=/opt/aira
ENV_FILE=/etc/aira-pb.env

if [ -f "$ENV_FILE" ]; then
	# Ya instalado antes: se reutilizan las claves.
	ADMIN_EMAIL="$(grep '^PB_SUPERUSER_EMAIL=' "$ENV_FILE" | cut -d= -f2-)"
	ADMIN_PASS="$(grep '^PB_SUPERUSER_PASSWORD=' "$ENV_FILE" | cut -d= -f2-)"
else
	ADMIN_EMAIL="$(ask 'Correo para el administrador de la base de datos: ')"
	if ! [[ "$ADMIN_EMAIL" =~ ^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$ ]]; then
		echo "Ese correo no parece válido."; exit 1
	fi
	ADMIN_PASS="$(openssl rand -base64 24 | tr -dc 'A-Za-z0-9' | head -c 20)"
fi

echo "==> Instalando programas necesarios..."
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y git unzip curl caddy python3 openssl

echo "==> Bajando el código y PocketBase..."
mkdir -p "$APP_DIR"
if [ -d "$APP_DIR/repo/.git" ]; then
	git -C "$APP_DIR/repo" pull --ff-only
else
	git clone --depth 1 https://github.com/fmanuelayr/aira-lms.git "$APP_DIR/repo" || {
		echo "No pude bajar el repo. ¿Está público en este momento? (Settings > Danger Zone > Change visibility)"; exit 1; }
fi
PB_DIR="$APP_DIR/repo/apps/pocketbase"
VER="$(tr -d '[:space:]' < "$PB_DIR/.pocketbase-version")"
case "$(uname -m)" in
	x86_64) ARCH=amd64 ;;
	aarch64|arm64) ARCH=arm64 ;;
	*) echo "Arquitectura no soportada: $(uname -m)"; exit 1 ;;
esac
if [ ! -x "$PB_DIR/pocketbase" ]; then
	curl -fL -o /tmp/pb.zip "https://github.com/pocketbase/pocketbase/releases/download/v${VER}/pocketbase_${VER}_linux_${ARCH}.zip" || {
		echo "No pude bajar PocketBase ${VER}. Bajalo a mano de github.com/pocketbase/pocketbase/releases y copialo a $PB_DIR"; exit 1; }
	unzip -o /tmp/pb.zip pocketbase -d "$PB_DIR"
	chmod +x "$PB_DIR/pocketbase"
fi

echo "==> Configurando el servicio..."
id aira >/dev/null 2>&1 || useradd --system --home "$APP_DIR" --shell /usr/sbin/nologin aira
mkdir -p "$APP_DIR/data"
chown -R aira:aira "$APP_DIR"

if [ ! -f "$ENV_FILE" ]; then
	printf 'PB_SUPERUSER_EMAIL=%s\nPB_SUPERUSER_PASSWORD=%s\n' "$ADMIN_EMAIL" "$ADMIN_PASS" > "$ENV_FILE"
	chmod 600 "$ENV_FILE"
fi

cat > /etc/systemd/system/aira-pb.service <<UNIT
[Unit]
Description=PocketBase (AIRA)
After=network.target

[Service]
User=aira
WorkingDirectory=$PB_DIR
EnvironmentFile=$ENV_FILE
ExecStart=$PB_DIR/pocketbase serve --http=127.0.0.1:8090 --dir=$APP_DIR/data --migrationsDir=$PB_DIR/pb_migrations --hooksDir=$PB_DIR/pb_hooks --hooksWatch=false
Restart=always

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable aira-pb >/dev/null
systemctl restart aira-pb

echo "==> Esperando que la base de datos arranque..."
OK=0
for _ in $(seq 1 30); do
	if curl -fsS http://127.0.0.1:8090/api/health >/dev/null 2>&1; then OK=1; break; fi
	sleep 2
done
if [ "$OK" -ne 1 ]; then
	echo "La base de datos no arrancó. Mirá el error con: journalctl -u aira-pb -n 40"; exit 1
fi

echo "==> Configurando la dirección segura (HTTPS)..."
cat > /etc/caddy/Caddyfile <<CADDY
$DOMAIN {
	reverse_proxy 127.0.0.1:8090
}
CADDY
systemctl restart caddy

if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
	ufw allow OpenSSH >/dev/null
	ufw allow 80/tcp >/dev/null
	ufw allow 443/tcp >/dev/null
fi

SECRET="$(openssl rand -hex 24)"

echo
read -r -p "¿Querés configurar ahora el envío de mails (recuperar contraseña)? [s/N]: " MAIL </dev/tty || MAIL=n
if [[ "$MAIL" =~ ^[sS]$ ]]; then
	S_HOST="$(ask 'Servidor de correo [smtp.hostinger.com]: ')"
	S_HOST="${S_HOST:-smtp.hostinger.com}"
	S_USER="$(ask 'Casilla que envía los mails (ej. no-reply@proyectoaira.com): ')"
	read -r -s -p "Contraseña de esa casilla: " S_PASS </dev/tty; echo
	A_EMAIL="$ADMIN_EMAIL" A_PASS="$ADMIN_PASS" S_HOST="$S_HOST" S_USER="$S_USER" S_PASS="$S_PASS" python3 - <<'PY' \
		&& echo "Mails configurados." || echo "No pude configurar los mails; se puede hacer después desde el panel."
import json, os, urllib.request
base = "http://127.0.0.1:8090"
def call(method, path, data, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = token
    req = urllib.request.Request(base + path, data=json.dumps(data).encode(), method=method, headers=headers)
    return json.load(urllib.request.urlopen(req))
tok = call("POST", "/api/collections/_superusers/auth-with-password",
           {"identity": os.environ["A_EMAIL"], "password": os.environ["A_PASS"]})["token"]
call("PATCH", "/api/settings", {
    "smtp": {"enabled": True, "host": os.environ["S_HOST"], "port": 465,
             "username": os.environ["S_USER"], "password": os.environ["S_PASS"], "tls": True},
    "meta": {"senderName": "FRANCISCOMAYR", "senderAddress": os.environ["S_USER"]},
}, tok)
PY
fi

cat <<FIN

=====================================================
 LISTO. Copiá estos 4 valores en Hostinger
 (web app > Variables de entorno) y volvé a desplegar:

 POCKETBASE_URL=https://$DOMAIN
 PB_SUPERUSER_EMAIL=$ADMIN_EMAIL
 PB_SUPERUSER_PASSWORD=$ADMIN_PASS
 INTERNAL_REQUEST_SECRET=$SECRET

 Guardalos en un lugar seguro. Después volvé a poner
 el repo de GitHub en privado.
=====================================================
FIN
