#!/bin/sh
# Runs the search and link tests with the JavaScript engine built into macOS.
cd "$(dirname "$0")/.." || exit 1
exec /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m tests/search.test.mjs
