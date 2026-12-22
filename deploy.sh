#!/bin/sh
set -xe
# prepare env
export PUBLIC_URL="/"

# prepare yarn
corepack enable
corepack prepare yarn@stable --activate

# installation deps
yarn --immutable

# deploy examples
yarn lerna run build --scope @berviantoleo/react-multi-crop
yarn lerna run build --scope @berviantoleo/react-multi-crop-demo

# deploy docs
yarn docs:build
yarn lerna run docs --scope @berviantoleo/react-multi-crop