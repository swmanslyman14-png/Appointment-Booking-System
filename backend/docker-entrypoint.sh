#!/bin/sh
set -e
# Deploy migrations separately with DIRECT_URL before starting the API.
exec "$@"
