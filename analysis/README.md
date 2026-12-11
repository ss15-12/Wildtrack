# WildTrack analysis

How raw data becomes the charts on the Analytics page.

```
Step 1  gbif_download.py
        GBIF.org  ->  datasets/raw/gbif/<key>.zip             (raw records, git-ignored)
                  ->  datasets/processed/gbif_download.json   (DOI + citation)

Step 2  analyse.py reads species.csv + conservation.csv + the GBIF zip
                  ->  analysis/outputs/analytics.json         (summary for the website)
                  ->  analysis/outputs/cleaning_report.md     (rows removed at each step)
                  ->  datasets/processed/gbif_occurrences_clean.csv  (for R on Day 11, git-ignored)

Step 3  analyse.R (R) reads the cleaned CSV + species.csv
                  ->  analysis/outputs/r_results.json         (test results for the website)
                  ->  analysis/outputs/figures/*.png          (ggplot2 figures)
                  ->  analysis/outputs/statistics_report.md   (readable summary)

Step 4  Flask GET /api/analytics serves analytics.json + r_results.json,
        GET /api/analytics/figures/<name>.png serves the figures  ->  Angular /analytics shows them
```

The heavy work runs once, offline. The web server only serves the small summaries and figures,
so it needs neither pandas nor R and stays fast.

## Setup (once)

From the project root, with the backend virtual environment active:

```powershell
pip install -r analysis/python/requirements.txt
```

## 1. Download GBIF records

You need a free account at https://www.gbif.org. Put your credentials in environment variables
for this PowerShell window only (they are never written to a file):

```powershell
$env:GBIF_USER = "your_username"      # username, not email
$env:GBIF_PWD  = "your_password"
python analysis/python/gbif_download.py
```

GBIF prepares the file on its servers; this usually takes a few minutes. If the window closes,
resume with `python analysis/python/gbif_download.py --key <download key>`.

## 2. Analyse

```powershell
python analysis/python/analyse.py
```

Re-run it whenever `species.csv`, `conservation.csv` or the GBIF download changes.

## 3. Statistics in R

Install the packages once (MASS comes with R):

```powershell
Rscript analysis/r/install_packages.R
```

Then, after `analyse.py` has written the cleaned CSV:

```powershell
Rscript analysis/r/analyse.R
```

| Question | Method | Why this method |
|---|---|---|
| Is each species recorded more or less often over time? | Negative binomial regression of records per year, Holm-adjusted p | Yearly counts vary far more than Poisson allows; Holm controls false alarms across 5 species |
| Is each species recorded more in some months? | Chi-square goodness of fit vs. days per month, Cohen's w | With thousands of records every p is tiny, so the effect size says how strong the pattern is |
| Do species differ in where they are recorded? | Chi-square test of independence (species x state), Cramer's V | Measures how strongly species and state are associated |
| Is being threatened linked to animal group (40 species)? | Fisher's exact test | Many groups hold only a few species, too few for chi-square |

The most recent year is left out of the trend models because publishers upload records late.

## Tests

```powershell
pytest analysis/python
Rscript -e "testthat::test_dir('analysis/r/tests')"
```

Both use small made-up datasets, so they run offline.

## What the analysis does

1. **Species dataset:** cross-tabulates IUCN category by animal group, threatened species by
   habitat, population trends, and how often each threat is listed.
2. **GBIF records:** removes absence records, missing or impossible coordinates, imprecise
   locations (over 10 km), records outside the year range, fossils and captive animals,
   other species and duplicates; standardises state names; generalises coordinates; then
   counts records by year, month, state and record type.
3. **Findings:** short plain-language statements computed from the numbers.

**Limitation:** occurrence records measure recording effort, not population size. Trends in record
counts mostly reflect how many people record wildlife.