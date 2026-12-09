#!/usr/bin/env bash
# Prueba 2 - Failover Multi-AZ.
# Consulta /health del ALB cada 2 segundos y muestra codigo HTTP, zona e instancia que responde.
# Ejecutar en una terminal mientras en otra se detiene una instancia.
#
# Uso: ./scripts/failover-watch.sh http://<dns-del-alb>
set -u
ALB="${1:?Uso: $0 http://<dns-del-alb>}"
ok=0; fail=0
printf "%-8s %-5s %-12s %-20s %s\n" "HORA" "HTTP" "AZ" "INSTANCIA" "OK/FALLO"
while true; do
  resp=$(curl -s --max-time 3 -w '\n%{http_code}' "$ALB/health" 2>/dev/null)
  code=$(echo "$resp" | tail -n1)
  body=$(echo "$resp" | head -n1)
  if [ "$code" = "200" ]; then
    ok=$((ok+1))
    az=$(echo "$body" | sed -n 's/.*"az":"\([^"]*\)".*/\1/p')
    inst=$(echo "$body" | sed -n 's/.*"instance":"\([^"]*\)".*/\1/p')
  else
    fail=$((fail+1)); az="-"; inst="-"
  fi
  printf "%-8s %-5s %-12s %-20s %s\n" "$(date +%H:%M:%S)" "${code:-000}" "$az" "$inst" "$ok/$fail"
  sleep 2
done
