#!/bin/sh
# Puts the committed contents of site/ online through the gh-pages branch.
cd "$(dirname "$0")" || exit 1
commit=$(git subtree split --prefix site main) && git push origin "$commit:refs/heads/gh-pages"
