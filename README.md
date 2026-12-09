# FinLogix - Proyecto TI3062 Unidad 4

Proyecto final de Gestión de Seguridad de la Información. El caso es la empresa FinLogix Austral,
que tenía su portal y su API en un solo servidor con las claves dentro del código. La idea es
levantar todo de nuevo en AWS pero bien hecho: dos zonas de disponibilidad, balanceador, secretos
fuera del código y un pipeline que revise la seguridad antes de desplegar.

Integrantes: Francisco Parra, Guido Zapata

## Qué hay en el repo

- `backend/` → LogixPay-API, una API en Node/Express con login y consulta de liquidaciones.
- `frontend/` → LogixPortal, página estática que consume la API, servida con nginx.
- `infra/template.yaml` → la plantilla de CloudFormation con toda la infraestructura.
- `.github/workflows/devsecops.yml` → el pipeline de GitHub Actions.
- `scripts/` → scripts que usamos para cargar credenciales del lab, probar el failover y borrar todo.
- `docker-compose.yml` → para probar la app en el computador antes de subirla.

## Cómo funciona

El pipeline corre con cada push a `main`:

1. Gitleaks revisa que no se haya subido ninguna clave al repo.
2. cfn-lint y Checkov revisan la plantilla de CloudFormation.
3. Se construyen las imágenes Docker y Trivy busca vulnerabilidades críticas.
4. Si todo pasa, se suben las imágenes a ECR y se despliega el stack con CloudFormation.

En AWS queda una VPC (10.20.0.0/16) con subredes en us-east-1a y us-east-1b, un Application Load
Balancer que manda `/` al frontend y `/api/*` al backend, y un Auto Scaling Group con una instancia
en cada zona. Las instancias solo aceptan tráfico desde el security group del ALB, no tienen SSH
abierto. Las claves de la API se generan en Secrets Manager y la instancia las lee al arrancar con su
rol. CloudTrail guarda los logs en un bucket S3 cifrado y versionado.

## Rutas de la API

- `GET /health` → estado, zona e instancia que respondió (lo usa el ALB para el health check).
- `POST /api/v1/auth/login` → recibe usuario y clave, devuelve un token JWT que dura 15 min.
- `GET /api/v1/liquidaciones` → necesita el token en el header `Authorization: Bearer ...`.

## Probar en local

```bash
cp .env.example .env     # poner cualquier clave, es solo para local
docker compose up --build
```

Después abrir http://localhost:8080.

## Desplegar en AWS Academy

1. Iniciar el lab y copiar las credenciales desde "AWS Details".
2. Cargarlas con `scripts/aws-academy-creds.ps1` y subirlas al repo con `scripts/set-github-secrets.ps1`
   (van en el environment `aws-academy` de GitHub).
3. Hacer push a `main` y esperar el pipeline, unos 8-10 minutos.
4. La URL del portal sale al final del job de deploy o con:

```bash
aws cloudformation describe-stacks --stack-name finlogix-prod --query "Stacks[0].Outputs"
```

Ojo: las credenciales del lab duran unas horas, si el deploy falla con `ExpiredToken` hay que repetir
el paso 2. Y al terminar de trabajar conviene correr `scripts/destroy.sh` para no gastar el crédito.

## Cosas que no pudimos hacer igual que en producción

- El lab no deja crear roles IAM, así que las instancias usan `LabInstanceProfile`. En la plantilla
  igual está el rol de mínimo privilegio (`CreateIamRole=true`) por si se usa en una cuenta normal.
- El ALB va por HTTP porque no tenemos dominio para pedir un certificado.
- Los nodos están en subredes públicas aisladas con security groups en vez de privadas con NAT,
  porque el NAT Gateway se come el presupuesto del lab.
