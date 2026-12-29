# Ask the world's data

Type a plain question, get a chart. Every figure is fetched live from
[Our World in Data](https://ourworldindata.org) (CC BY 4.0). No account, key or AI service.

**Live site:** https://sp-ps.github.io/ask-the-worlds-data/

- **Open it locally:** `python3 -m http.server 8000`, then http://localhost:8000/site/
- **Test search, links and data reading:** `tests/run.sh`
- **Test the page against live data:** `python3 tests/page.py` (needs Chrome)
- **Pick up newly added chart titles:** `python3 pipeline/build_index.py`

- **Update the live site:** commit your changes, then run `./publish.sh`

This is an independent project, not run or endorsed by Our World in Data.

`site/` is the whole website and has no build step. `site/data/` holds only chart titles,
place names and map borders. How a question becomes a chart:

1. `search.js` reads the places, years, view and topic, and pins common topics to a chart.
2. `find.js` sends any other topic to Our World in Data's search.
3. `data.js` downloads that chart's data and `charts.js` draws it. Charts that can't be
   redrawn are shown in Our World in Data's own frame.
