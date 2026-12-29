# Ask the world's data

Type a plain question, get a chart. Data from Our World in Data (CC BY 4.0).

- **Open it:** `python3 -m http.server 8000`, then http://localhost:8000/site/
- **Refresh health and society data:** `python3 pipeline/build.py`
- **Test search and links:** `tests/run.sh`
- **Test the page:** open http://localhost:8000/tests/ui.html

`site/` is the whole website and has no build step. `pipeline/metrics.json` lists the
15 indicators the refresh covers; the climate, energy, population and GDP series are
still the files from the original page.
