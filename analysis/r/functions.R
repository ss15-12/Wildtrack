# WildTrack R analysis: the statistical functions (Day 11).
#
# Every function takes plain data frames and returns plain data frames or lists,
# so each one can be tested on its own with a few made-up rows (see tests/).
# analyse.R loads these with source() and runs them on the real GBIF data.

suppressPackageStartupMessages({
  library(dplyr)
  library(tidyr)
  library(MASS, include.only = "glm.nb")   # only glm.nb: MASS also has a select() that would clash with dplyr
})

MONTH_NAMES <- month.abb                   # "Jan" ... "Dec", built into R
# Average days per month (Feb includes leap years), so longer months are expected to have more records
DAYS_IN_MONTH <- c(31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31)
NO_STATE <- c("Not recorded / at sea", "Other / unclear")
THREATENED <- c("CR", "EN", "VU")


# ---------------------------------------------------------------------------
# Small helpers
# ---------------------------------------------------------------------------

#' Plain-words size of an effect (Cohen's w or Cramer's V), using Cohen's usual cut-offs.
effect_strength <- function(value) {
  cut(value, breaks = c(-Inf, 0.1, 0.3, 0.5, Inf),
      labels = c("negligible", "small", "medium", "large"), right = FALSE) |> as.character()
}

#' Round to a number of significant figures, keeping very small p-values readable.
signif_or_na <- function(x, digits = 3) ifelse(is.na(x), NA, signif(x, digits))


# ---------------------------------------------------------------------------
# 1. Trends in yearly records
# ---------------------------------------------------------------------------

#' Records per species per year, including years with zero records.
yearly_counts <- function(clean, years) {
  clean |>
    filter(year %in% years) |>
    count(species_id, common_name, year, name = "records") |>
    complete(nesting(species_id, common_name), year = years, fill = list(records = 0))
}

#' Fit a trend model to one species' yearly counts.
#'
#' Counts are modelled with a NEGATIVE BINOMIAL regression: like Poisson regression, it suits
#' counts and gives a "% change per year", but it allows the year-to-year spread to be much
#' larger than Poisson assumes. Wildlife records are like that (one big survey can double a
#' year's count), and Poisson would then report far too much confidence.
#'
#' Returns one row: change per year with a 95% confidence interval and p-value.
fit_trend <- function(counts) {
  counts <- counts |> mutate(t = year - min(year))   # years since the start: 0, 1, 2, ...

  # How badly does Poisson fit? Its dispersion should be about 1; much larger means overdispersion.
  poisson_fit <- glm(records ~ t, family = poisson, data = counts)
  dispersion <- sum(residuals(poisson_fit, type = "pearson")^2) / poisson_fit$df.residual

  fit <- tryCatch(
    suppressWarnings(glm.nb(records ~ t, data = counts)),
    error = function(e) NULL
  )
  model <- "Negative binomial"
  # glm.nb can fail when a species has almost no records; fall back to a quasi-Poisson model,
  # which also allows extra spread (it scales Poisson's standard errors by the dispersion)
  if (is.null(fit) || !fit$converged) {
    fit <- glm(records ~ t, family = quasipoisson, data = counts)
    model <- "Quasi-Poisson"
  }

  estimate <- coef(summary(fit))["t", ]
  beta <- estimate[[1]]
  se <- estimate[[2]]
  p_value <- estimate[[4]]
  tibble(
    model = model,
    rate_ratio = exp(beta),                       # multiplier per year: 1.10 = +10% a year
    change_per_year = (exp(beta) - 1) * 100,
    ci_low = (exp(beta - 1.96 * se) - 1) * 100,   # 95% confidence interval for the change
    ci_high = (exp(beta + 1.96 * se) - 1) * 100,
    p_value = p_value,
    poisson_dispersion = dispersion,
    fit = list(fit)                               # kept for drawing the fitted line
  )
}

#' Fit a trend for every species, then adjust p-values for testing several species at once.
#'
#' Testing 5 species at the 5% level gives about a 23% chance of at least one false alarm.
#' Holm's method adjusts the p-values so the chance of ANY false alarm stays at 5%.
trend_table <- function(clean, years) {
  yearly_counts(clean, years) |>
    group_by(species_id, common_name) |>
    group_modify(~ fit_trend(.x)) |>
    ungroup() |>
    mutate(
      p_adjusted = p.adjust(p_value, method = "holm"),
      verdict = case_when(
        p_adjusted >= 0.05 ~ "No clear change",
        change_per_year > 0 ~ "Recorded more often",
        TRUE ~ "Recorded less often"
      )
    )
}

#' Fitted line and 95% band for each species, for the trend figure.
trend_curves <- function(trends, years) {
  trends |>
    rowwise() |>
    reframe(
      species_id = species_id,
      common_name = common_name,
      year = seq(min(years), max(years), by = 0.25),
      {
        pred <- predict(fit, newdata = data.frame(t = year - min(years)), type = "link", se.fit = TRUE)
        tibble(fitted = exp(pred$fit), low = exp(pred$fit - 1.96 * pred$se.fit),
               high = exp(pred$fit + 1.96 * pred$se.fit))
      }
    )
}


# ---------------------------------------------------------------------------
# 2. Seasonality
# ---------------------------------------------------------------------------

#' Records per species per month (records without a month are left out).
monthly_counts <- function(clean) {
  clean |>
    filter(!is.na(month)) |>
    count(species_id, common_name, month, name = "records") |>
    complete(nesting(species_id, common_name), month = 1:12, fill = list(records = 0)) |>
    group_by(species_id) |>
    mutate(share = records / sum(records)) |>
    ungroup()
}

#' Is a species recorded evenly through the year?
#'
#' Chi-square goodness-of-fit test against "no season": each month's expected share is
#' proportional to its number of days. With thousands of records even a tiny difference gives
#' p < 0.001, so we also report Cohen's w, an EFFECT SIZE that says how big the pattern is.
seasonality_test <- function(month_counts) {
  observed <- month_counts$records[order(month_counts$month)]
  expected_share <- DAYS_IN_MONTH / sum(DAYS_IN_MONTH)
  test <- suppressWarnings(chisq.test(observed, p = expected_share))
  n <- sum(observed)
  peak <- which.max(observed)
  tibble(
    records = n,
    peak_month = MONTH_NAMES[peak],
    peak_share = observed[peak] / n,
    chi_square = unname(test$statistic),
    df = unname(test$parameter),
    p_value = test$p.value,
    effect_size = sqrt(unname(test$statistic) / n),     # Cohen's w
    strength = effect_strength(sqrt(unname(test$statistic) / n))
  )
}

seasonality_table <- function(clean) {
  monthly_counts(clean) |>
    group_by(species_id, common_name) |>
    group_modify(~ seasonality_test(.x)) |>
    ungroup()
}


# ---------------------------------------------------------------------------
# 3. Where each species is recorded
# ---------------------------------------------------------------------------

#' Do the species differ in which states they are recorded in?
#'
#' Chi-square test of independence on the species x state table, with Cramer's V as the
#' effect size (0 = identical spread across states, 1 = each species in its own states).
#' Records with no state (mostly at sea) are left out, because "no state" isn't a place.
state_association <- function(clean) {
  located <- clean |> filter(!state %in% NO_STATE)
  table <- table(located$common_name, located$state)
  test <- suppressWarnings(chisq.test(table, correct = FALSE))   # no Yates correction: V should be exactly 0 to 1
  n <- sum(table)
  v <- sqrt(unname(test$statistic) / (n * (min(dim(table)) - 1)))

  # Each species' main state: where the largest share of its located records was made
  main_states <- lapply(rownames(table), function(species) {
    state <- colnames(table)[which.max(table[species, ])]
    list(commonName = species, state = state,
         share = round(table[species, state] / sum(table[species, ]), 3))
  })

  list(
    recordsUsed = n,
    recordsWithoutState = nrow(clean) - n,
    states = colnames(table),
    chiSquare = signif_or_na(unname(test$statistic)),
    df = unname(test$parameter),
    pValue = test$p.value,
    cramersV = round(v, 3),
    strength = effect_strength(v),
    mainStates = main_states
  )
}

#' Share of each species' located records in each state, for the figure.
state_shares <- function(clean) {
  clean |>
    filter(!state %in% NO_STATE) |>
    count(common_name, state, name = "records") |>
    group_by(common_name) |>
    mutate(share = records / sum(records)) |>
    ungroup()
}


# ---------------------------------------------------------------------------
# 4. The WildTrack species list
# ---------------------------------------------------------------------------

#' Is being threatened associated with animal group, in the 40 WildTrack species?
#'
#' With only 40 species many table cells hold 0-3 species, too few for a chi-square test.
#' Fisher's exact test works out the p-value exactly instead of relying on an approximation.
status_by_group_test <- function(species) {
  counts <- species |>
    mutate(threatened = iucn_status %in% THREATENED) |>
    count(category, threatened) |>
    pivot_wider(names_from = threatened, values_from = n, values_fill = 0)
  if (!"TRUE" %in% names(counts)) counts$`TRUE` <- 0
  if (!"FALSE" %in% names(counts)) counts$`FALSE` <- 0

  test <- fisher.test(as.matrix(counts[, c("TRUE", "FALSE")]))
  list(
    test = "Fisher's exact test",
    species = nrow(species),
    pValue = signif_or_na(test$p.value),
    table = lapply(seq_len(nrow(counts)), function(i) list(
      category = counts$category[i], threatened = counts$`TRUE`[i], notThreatened = counts$`FALSE`[i]
    )),
    conclusion = if (test$p.value < 0.05) {
      "The share of threatened species differs between animal groups in this list."
    } else {
      "No clear evidence that the share of threatened species differs between animal groups in this list."
    }
  )
}