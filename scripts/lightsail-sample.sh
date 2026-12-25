#!/usr/bin/env bash
# Deploy a reviewed, previously registered image to an existing service only.
set -euo pipefail
: "${REGION:?Set the approved AWS region}"
: "${SERVICE:?Set the existing Lightsail service name}"
: "${IMAGE:?Set the exact registered Lightsail image including its version}"
: "${ORIGIN:?Set the exact HTTPS endpoint without trailing slash}"
[[ "$SERVICE" =~ ^[a-z0-9-]+$ && "$REGION" =~ ^[a-z0-9-]+$ ]]
[[ "$IMAGE" =~ ^:${SERVICE}\.[a-zA-Z0-9-]+\.[0-9]+$ ]]
[[ "$ORIGIN" =~ ^https://${SERVICE}\.[a-z0-9.-]+\.cs\.amazonlightsail\.com$ ]]
containers=$(printf '{"desk":{"image":"%s","ports":{"8000":"HTTP"},"environment":{"MUDICHACHU_MODE":"offline","MUDICHACHU_ORIGIN":"%s"}}}' "$IMAGE" "$ORIGIN")
endpoint='{"containerName":"desk","containerPort":8000,"healthCheck":{"path":"/health","successCodes":"200"}}'
if [[ ${1:-} == --preview ]]; then
  printf '%s\n' "$containers" "$endpoint"
  exit 0
fi
[[ ${1:-} == --deploy && ${OWNER_APPROVED_SAMPLE:-} == yes ]] || exit 2
actual=$(timeout 20 aws lightsail get-container-services --service-name "$SERVICE" --region "$REGION" --query 'containerServices[0].[url,power,scale]' --output text --no-cli-pager)
read -r url power scale <<<"$actual"
[[ "${url%/}" == "$ORIGIN" && "$power" == nano && "$scale" == 1 ]]
timeout 45 aws lightsail create-container-service-deployment --service-name "$SERVICE" --region "$REGION" --containers "$containers" --public-endpoint "$endpoint" --query 'containerService.state' --output text --no-cli-pager
