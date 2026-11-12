#!/bin/sh
# 个人版只启动 Next.js 应用，不启动额外实时服务。
set -eu

exec node server.js
