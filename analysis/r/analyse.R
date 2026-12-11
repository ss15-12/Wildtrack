# WildTrack R analysis (Day 11): statistics on the cleaned GBIF records.
#
# Python (Day 10) cleaned the data and described it. R answers questions with statistical tests:
#   1. Trends:      is each species being recorded more or less often over the years?
#   2. Seasonality: is each species recorded more in some months than others, and how strongly?
#   3. Location:    do the species differ in which states they are recorded in?
#   4. Species list: is being threatened associated with animal group in the 40 WildTrack species?
#
# Inputs (written by the Python step):
#   datasets/processed/gbif_occurrences_clean.csv   cleaned, generalised GBIF records
#   datasets/processed/gbif_download.json           years covered + citation
#   datasets/processed/species.csv                  the 40 WildTrack species
# Outputs:
#   analysis/outputs/r_results.json                 numbers shown on the Analytics page (committed)
#   analysis/outputs/figures/*.png                  ggplot2 figures (committed)
#   analysis/outputs/statistics_report.md           readable summary for GitHub (committed)
#
# Run from the project root:
#   Rscript analysis/r/analyse.R

if (!file.exists("datasets/processed/species.csv")) {
  stop("Run this from the project root (the folder that contains datasets/ and analysis/).", call. = FALSE)
}

source("analysis/r/functions.R")
suppressPackageStartupMessages({
  library(ggplot2)
  library(jsonlite)
})

CLEAN_CSV <- "datasets/processed/gbif_occurrences_clean.csv"
METADATA_JSON <- "datasets/processed/gbif_download.json"
SPECIES_CSV <- "datasets/processed/species.csv"
OUTPUT_DIR <- "analysis/outputs"
FIGURE_DIR <- file.path(OUTPUT_DIR, "figures")

# The most recent year is left out of trend tests: data publishers often upload records
# months or years late, so the last year always looks like a sudden drop.
INCOMPLETE_YEARS <- 1

# Site colours (from frontend/src/styles.css), so the figures match the website
FOREST <- "#2f6b3a"
FOREST_DEEP <- "#142a18"
CREAM <- "#f6f3ea"
MUTED <- "#55584f"

if (!file.exists(CLEAN_CSV)) {
  stop("No cleaned GBIF data. Run python analysis/python/analyse.py first.", call. = FALSE)
}

# ---------------------------------------------------------------------------
# Load
# ---------------------------------------------------------------------------
metadata <- fromJSON(METADATA_JSON)
clean <- read.csv(CLEAN_CSV, stringsAsFactors = FALSE)
species <- read.csv(SPECIES_CSV, stringsAsFactors = FALSE)
cat(sprintf("Loaded %s cleaned GBIF records and %d species\n", format(nrow(clean), big.mark = ","), nrow(species)))

all_years <- metadata$yearFrom:metadata$yearTo
years <- metadata$yearFrom:(metadata$yearTo - INCOMPLETE_YEARS)
excluded_years <- setdiff(all_years, years)
analysed <- clean |> filter(year %in% years)

# Species in download order, so tables and figures always list them the same way
species_order <- metadata$species$commonName
iucn <- setNames(species$iucn_status, species$common_name)

# ---------------------------------------------------------------------------
# 1. Trends
# ---------------------------------------------------------------------------
cat(sprintf("1. Trend models (%d-%d)\n", min(years), max(years)))
trends <- trend_table(analysed, years)
for (i in seq_len(nrow(trends))) {
  with(trends[i, ], cat(sprintf("   %-18s %+6.1f%% a year (95%% CI %+.1f to %+.1f), Holm p = %.3g  -> %s\n",
                                common_name, change_per_year, ci_low, ci_high, p_adjusted, verdict)))
}

counts_all <- yearly_counts(clean, all_years) |>
  mutate(analysed = year %in% years, common_name = factor(common_name, species_order))
curves <- trend_curves(trends, years) |> mutate(common_name = factor(common_name, species_order))
labels <- with(trends, setNames(
  sprintf("%s\n%+.0f%% a year\n%s", common_name, change_per_year, verdict), common_name))

trend_plot <- ggplot(counts_all, aes(year, records)) +
  geom_ribbon(data = curves, aes(year, ymin = low, ymax = high), inherit.aes = FALSE,
              fill = FOREST, alpha = 0.15) +
  geom_line(data = curves, aes(year, fitted), colour = FOREST, linewidth = 1) +
  geom_point(data = \(d) filter(d, records > 0), aes(shape = analysed), colour = FOREST_DEEP, size = 2) +
  scale_shape_manual(values = c(`TRUE` = 16, `FALSE` = 1),
                     labels = c(`TRUE` = "Used in the model", `FALSE` = "Excluded (incomplete year)"),
                     name = NULL) +
  scale_x_continuous(breaks = all_years[all_years %% 2 == 0]) +
  # Log scale: a steady % change per year is a straight line, and species with 10 or 30,000
  # records a year can be compared by the slope of their lines
  scale_y_log10(labels = scales::label_comma()) +
  facet_wrap(~common_name, scales = "free_y", ncol = 5, labeller = as_labeller(labels)) +
  labs(x = NULL, y = "Records per year (log scale)",
       caption = "Line: negative binomial regression with 95% band. Counts reflect recording effort, not population size.") +
  theme_minimal(base_size = 11) +
  theme(legend.position = "bottom", strip.text = element_text(face = "bold", hjust = 0),
        plot.caption = element_text(colour = MUTED), panel.grid.minor = element_blank())

# ---------------------------------------------------------------------------
# 2. Seasonality
# ---------------------------------------------------------------------------
cat("2. Seasonality tests\n")
seasons <- seasonality_table(analysed)
for (i in seq_len(nrow(seasons))) {
  with(seasons[i, ], cat(sprintf("   %-18s peak %s (%.0f%%), Cohen's w = %.2f (%s)\n",
                                 common_name, peak_month, peak_share * 100, effect_size, strength)))
}

month_shares <- monthly_counts(analysed) |>
  mutate(common_name = factor(common_name, rev(species_order)), month = factor(MONTH_NAMES[month], MONTH_NAMES))
season_plot <- ggplot(month_shares, aes(month, common_name, fill = share)) +
  geom_tile(colour = "white", linewidth = 0.8) +
  geom_text(aes(label = sprintf("%.0f", share * 100),
                colour = share > 0.6 * max(share)), size = 3.2, show.legend = FALSE) +
  scale_colour_manual(values = c(`TRUE` = "white", `FALSE` = FOREST_DEEP)) +
  scale_fill_gradient(low = CREAM, high = FOREST, labels = scales::label_percent(), name = "Share of\nthe species'\nrecords") +
  labs(x = NULL, y = NULL, caption = "Numbers: % of each species' records made in that month. An even spread would be about 8% a month.") +
  theme_minimal(base_size = 11) +
  theme(panel.grid = element_blank(), plot.caption = element_text(colour = MUTED))

# ---------------------------------------------------------------------------
# 3. Where species are recorded
# ---------------------------------------------------------------------------
cat("3. Species x state association\n")
states <- state_association(analysed)
states$mainStates <- states$mainStates[order(match(sapply(states$mainStates, `[[`, "commonName"), species_order))]
cat(sprintf("   Cramer's V = %.2f (%s), %s records with a state\n",
            states$cramersV, states$strength, format(states$recordsUsed, big.mark = ",")))

shares <- state_shares(analysed) |>
  complete(common_name, state, fill = list(records = 0, share = 0)) |>   # 0 instead of a blank cell
  mutate(common_name = factor(common_name, rev(species_order)))
state_plot <- ggplot(shares, aes(state, common_name, fill = share)) +
  geom_tile(colour = "white", linewidth = 0.8) +
  geom_text(aes(label = ifelse(share >= 0.005, sprintf("%.0f", share * 100), "")), size = 3.2,
            colour = ifelse(shares$share > 0.5, "white", FOREST_DEEP)) +
  scale_fill_gradient(low = CREAM, high = FOREST, labels = scales::label_percent(), name = "Share of\nthe species'\nrecords") +
  scale_x_discrete(labels = function(x) gsub(" ", "\n", x)) +
  labs(x = NULL, y = NULL, caption = "Numbers: % of each species' records (with a state) made in that state or territory.") +
  theme_minimal(base_size = 11) +
  theme(panel.grid = element_blank(), plot.caption = element_text(colour = MUTED))

# ---------------------------------------------------------------------------
# 4. The species list
# ---------------------------------------------------------------------------
cat("4. Threatened status by animal group (40 species)\n")
status_test <- status_by_group_test(species)
cat(sprintf("   Fisher's exact test p = %.3f\n", status_test$pValue))

# ---------------------------------------------------------------------------
# Save figures
# ---------------------------------------------------------------------------
dir.create(FIGURE_DIR, recursive = TRUE, showWarnings = FALSE)
figures <- list(
  list(file = "trends.png", plot = trend_plot, width = 12, height = 4.2,
       title = "Records per year with fitted trends",
       alt = paste("Five small charts, one per species, showing records per year from", min(all_years), "to",
                   max(all_years), "with a fitted trend line and 95% band.")),
  list(file = "seasonality.png", plot = season_plot, width = 10, height = 3.6,
       title = "Share of each species' records by month",
       alt = "Heat map of species by month; darker cells mean a larger share of that species' records."),
  list(file = "states.png", plot = state_plot, width = 10, height = 3.6,
       title = "Share of each species' records by state",
       alt = "Heat map of species by state or territory; darker cells mean a larger share of that species' records.")
)
for (f in figures) {
  ggsave(file.path(FIGURE_DIR, f$file), f$plot, width = f$width, height = f$height, dpi = 150, bg = "white")
}

# ---------------------------------------------------------------------------
# Results file for the website
# ---------------------------------------------------------------------------
describe_trend <- function(row) {
  if (row$verdict == "No clear change") {
    sprintf("%s: no clear change in records per year once year-to-year swings are allowed for.", row$common_name)
  } else {
    sprintf("%s: %s, about %+.0f%% a year (95%% CI %+.0f%% to %+.0f%%).", row$common_name,
            tolower(row$verdict), row$change_per_year, row$ci_low, row$ci_high)
  }
}
strongest_season <- seasons[which.max(seasons$effect_size), ]
insights <- c(
  vapply(seq_len(nrow(trends)), function(i) describe_trend(trends[i, ]), character(1)),
  sprintf("%s has the strongest seasonal pattern (Cohen's w = %.2f, %s): %.0f%% of its records are in %s.",
          strongest_season$common_name, strongest_season$effect_size, strongest_season$strength,
          strongest_season$peak_share * 100, strongest_season$peak_month),
  sprintf("The species are recorded in very different states (Cramer's V = %.2f, a %s association).",
          states$cramersV, states$strength),
  status_test$conclusion
)

order_by <- function(df) df[order(match(df$common_name, species_order)), ]
trends_out <- order_by(trends)
seasons_out <- order_by(seasons)

results <- list(
  generatedAt = format(Sys.time(), "%Y-%m-%dT%H:%M:%S%z"),
  rVersion = paste(R.version$major, R.version$minor, sep = "."),
  packages = lapply(setNames(nm = c("dplyr", "tidyr", "ggplot2", "MASS", "jsonlite")),
                    function(p) as.character(packageVersion(p))),
  yearsAnalysed = list(from = min(years), to = max(years), excluded = I(excluded_years),   # I(): keep as a list
                       reason = "Records for the most recent year are still being uploaded by data publishers."),
  trends = lapply(seq_len(nrow(trends_out)), function(i) with(trends_out[i, ], list(
    speciesId = species_id, commonName = common_name, iucnStatus = unname(iucn[common_name]),
    model = model, changePerYear = round(change_per_year, 1),
    ciLow = round(ci_low, 1), ciHigh = round(ci_high, 1),
    pValue = signif_or_na(p_value), pAdjusted = signif_or_na(p_adjusted),
    poissonDispersion = round(poisson_dispersion, 1), verdict = verdict))),
  seasonality = lapply(seq_len(nrow(seasons_out)), function(i) with(seasons_out[i, ], list(
    speciesId = species_id, commonName = common_name, records = records,
    peakMonth = peak_month, peakShare = round(peak_share, 3),
    chiSquare = signif_or_na(chi_square), df = df, pValue = signif_or_na(p_value),
    effectSize = round(effect_size, 3), strength = strength))),
  states = states,
  speciesStatus = status_test,
  # Pixel size lets the web page reserve space for each image before it loads
  figures = lapply(figures, function(f) list(file = f$file, title = f$title, alt = f$alt,
                                             width = f$width * 150, height = f$height * 150)),
  insights = insights
)
write_json(results, file.path(OUTPUT_DIR, "r_results.json"), auto_unbox = TRUE, pretty = TRUE, digits = NA)

# ---------------------------------------------------------------------------
# Readable report for GitHub
# ---------------------------------------------------------------------------
fmt_p <- function(p) ifelse(p < 0.001, "< 0.001", sprintf("%.3f", p))
report <- c(
  "# WildTrack statistical analysis (R)", "",
  sprintf("Data: %s", metadata$citation), "",
  sprintf("Years analysed: %d-%d. %s left out because records for the most recent year are still being uploaded.",
          min(years), max(years), paste(excluded_years, collapse = ", ")), "",
  "## 1. Trends in records per year (negative binomial regression, Holm-adjusted p)", "",
  "| Species | Change per year | 95% CI | Adjusted p | Verdict |", "|---|---:|---:|---:|---|",
  sprintf("| %s | %+.1f%% | %+.1f%% to %+.1f%% | %s | %s |", trends_out$common_name, trends_out$change_per_year,
          trends_out$ci_low, trends_out$ci_high, fmt_p(trends_out$p_adjusted), trends_out$verdict), "",
  "## 2. Seasonality (chi-square goodness of fit, Cohen's w)", "",
  "| Species | Peak month | Share in peak | Cohen's w | Strength |", "|---|---|---:|---:|---|",
  sprintf("| %s | %s | %.0f%% | %.2f | %s |", seasons_out$common_name, seasons_out$peak_month,
          seasons_out$peak_share * 100, seasons_out$effect_size, seasons_out$strength), "",
  "## 3. Species x state (chi-square test of independence)", "",
  sprintf("Cramer's V = %.2f (%s), p %s, %s records with a state.", states$cramersV, states$strength,
          fmt_p(states$pValue), format(states$recordsUsed, big.mark = ",")), "",
  "## 4. Threatened status by animal group (Fisher's exact test, 40 species)", "",
  sprintf("p = %.3f. %s", status_test$pValue, status_test$conclusion), "",
  "Record counts measure recording effort (how often people record a species), not population size.", ""
)
writeLines(report, file.path(OUTPUT_DIR, "statistics_report.md"), useBytes = TRUE)

cat(sprintf("Wrote %s/r_results.json, statistics_report.md and %d figures\n", OUTPUT_DIR, length(figures)))