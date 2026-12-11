# WildTrack statistical analysis (R)

Data: GBIF.org (2026-12-10) GBIF Occurrence Download https://doi.org/10.15468/dl.eczjd2

Years analysed: 2016-2024. 2025 left out because records for the most recent year are still being uploaded.

## 1. Trends in records per year (negative binomial regression, Holm-adjusted p)

| Species | Change per year | 95% CI | Adjusted p | Verdict |
|---|---:|---:|---:|---|
| Koala | +21.3% | +13.9% to +29.3% | < 0.001 | Recorded more often |
| Platypus | +27.4% | +23.4% to +31.5% | < 0.001 | Recorded more often |
| Green sea turtle | +46.9% | +29.8% to +66.2% | < 0.001 | Recorded more often |
| Whale shark | -9.9% | -26.4% to +10.3% | 0.312 | No clear change |
| Great white shark | -52.1% | -62.4% to -39.0% | < 0.001 | Recorded less often |

## 2. Seasonality (chi-square goodness of fit, Cohen's w)

| Species | Peak month | Share in peak | Cohen's w | Strength |
|---|---|---:|---:|---|
| Koala | Oct | 15% | 0.36 | medium |
| Platypus | Sep | 20% | 0.54 | large |
| Green sea turtle | May | 17% | 0.58 | large |
| Whale shark | Jan | 16% | 0.45 | medium |
| Great white shark | Oct | 13% | 0.39 | medium |

## 3. Species x state (chi-square test of independence)

Cramer's V = 0.55 (large), p < 0.001, 165,642 records with a state.

## 4. Threatened status by animal group (Fisher's exact test, 40 species)

p = 0.898. No clear evidence that the share of threatened species differs between animal groups in this list.

Record counts measure recording effort (how often people record a species), not population size.

