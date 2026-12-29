#!/bin/sh
# Runs the offline tests side by side with the JavaScript engine built into macOS.
cd "$(dirname "$0")/.." || exit 1
jsc=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
"$jsc" -m tests/search.test.mjs & a=$!
"$jsc" -m tests/data.test.mjs & b=$!
wait $a; x=$?
wait $b; y=$?
exit $((x || y))
