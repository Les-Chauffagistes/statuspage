#!/bin/sh
set -e

# Injection des secrets Swarm
export DATABASE_URL="postgresql://${DB_USER}:$(cat /run/secrets/db_password)@${DB_HOST}:5432/${DB_NAME}"
export UPTIME_ROBOT_API_KEY=$(cat /run/secrets/uptime_robot_api_key)
export JWT_SECRET=$(cat /run/secrets/jwt_secret)

# Configuration publique du navigateur
cat > public/config.js << CONF
window.__CONFIG__ = {
  BASE_URL: "${BASE_URL:-}",
  AUTH_URL: "${AUTH_URL:-}",
  AUTH_API_URL: "${AUTH_API_URL:-}",
};
CONF

echo "Applying migrations..."
until npx prisma migrate deploy; do
  echo "DB pas prête, retry..."
  sleep 2
done

echo "Migrations OK, starting..."
exec node server.js
