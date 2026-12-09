#!/usr/bin/env bash
# Elimina todo lo creado por el proyecto para no consumir presupuesto de AWS Academy.
# El bucket S3 esta versionado, asi que hay que vaciarlo (incluidas versiones) antes del delete-stack.
#
# Uso: ./scripts/destroy.sh [nombre-del-stack]
set -euo pipefail
STACK="${1:-finlogix-prod}"
REGION="${AWS_REGION:-us-east-1}"

BUCKET=$(aws cloudformation describe-stacks --stack-name "$STACK" --region "$REGION" \
  --query "Stacks[0].Outputs[?OutputKey=='ArtifactsBucketName'].OutputValue" --output text 2>/dev/null || true)

if [ -n "$BUCKET" ] && [ "$BUCKET" != "None" ]; then
  echo "Vaciando bucket $BUCKET (objetos y versiones)..."
  aws s3api list-object-versions --bucket "$BUCKET" --output json \
    --query '{Objects: [Versions[].{Key:Key,VersionId:VersionId}, DeleteMarkers[].{Key:Key,VersionId:VersionId}][] }' \
    > /tmp/versions.json
  if grep -q '"Key"' /tmp/versions.json; then
    aws s3api delete-objects --bucket "$BUCKET" --delete "file:///tmp/versions.json" >/dev/null
  fi
fi

echo "Eliminando stack $STACK..."
aws cloudformation delete-stack --stack-name "$STACK" --region "$REGION"
aws cloudformation wait stack-delete-complete --stack-name "$STACK" --region "$REGION"
echo "Stack eliminado."

for repo in finlogix/logixpay-api finlogix/logixportal; do
  if aws ecr describe-repositories --repository-names "$repo" --region "$REGION" >/dev/null 2>&1; then
    echo "Eliminando repositorio ECR $repo..."
    aws ecr delete-repository --repository-name "$repo" --region "$REGION" --force >/dev/null
  fi
done
echo "Limpieza completa."
