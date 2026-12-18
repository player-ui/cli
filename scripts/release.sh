#!/usr/bin/env bash
# See https://github.com/bazelbuild/rules_nodejs/blob/stable/scripts/publish_release.sh 

set -u -o pipefail

readonly PKG_NPM_LABELS=`bazel query --output=label 'kind("npm_package rule", //...) - attr("tags", "\[.*do-not-publish.*\]", //...)'`
NPM_TAG=canary

# Called by auto -- `release` for normal releases or `snapshot` for canary/next.
readonly RELEASE_TYPE=${1:-snapshot}
readonly CURRENT_BRANCH=`git symbolic-ref --short HEAD`

if [ "$RELEASE_TYPE" == "snapshot" ] && [ "$CURRENT_BRANCH" == "main" ]; then
  NPM_TAG=next
elif [ "$RELEASE_TYPE" == "release" ] && [ "$CURRENT_BRANCH" == "main" ]; then
  # Releases off the main branch are for older majors. 
  # Don't want to bump the latest tag for those

  NPM_TAG=latest
fi

# This script has no `set -e`, so a failed publish has to be caught here. Otherwise auto sees a
# zero exit, reports the version as published, and the job passes with nothing on the registry.
# A version that is already on the registry is not an error, so a rerun after a partial
# release can still finish.
NPM_FAILED=0
for pkg in $PKG_NPM_LABELS ; do
  status=0
  out=$(bazel run --config=release -- ${pkg}.npm-publish --access public --tag ${NPM_TAG} 2>&1) || status=$?
  echo "$out"
  if [ "$status" -ne 0 ]; then
    if echo "$out" | grep -q -E 'previously published versions|cannot publish over'; then
      echo "Skipping ${pkg}: this version is already published."
    else
      NPM_FAILED=1
    fi
  fi
done

if [ "$NPM_FAILED" -ne 0 ]; then
  echo "NPM publish failed for at least one package." >&2
  exit 1
fi

# Python Publishing

readonly PKG_PYPI_LABELS=`bazel query --output=label 'kind("py_wheel rule", //...) - attr("tags", "\[.*do-not-publish.*\]", //...)'`

for pkg in $PKG_PYPI_LABELS ; do
  TWINE_USERNAME=$PYPI_USER TWINE_PASSWORD=$PYPI_TOKEN bazel run --config=release ${pkg}.publish --
done