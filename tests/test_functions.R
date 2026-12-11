# Tests for functions.R. Run from the project root:
#   Rscript -e "testthat::test_dir('analysis/r/tests')"
# testthat runs this file from inside analysis/r/tests, so functions.R is one folder up.
library(testthat)
source("../functions.R")

# A tiny made-up dataset: two species, three years
make_records <- function(species_id, name, counts_by_year, month = 1, state = "Queensland") {
  rows <- lapply(names(counts_by_year), function(y) {
    data.frame(species_id = species_id, common_name = name, year = as.integer(y),
               month = month, state = state)[rep(1, counts_by_year[[y]]), ]
  })
  do.call(rbind, rows)
}

test_that("yearly counts include years with no records", {
  clean <- make_records(1, "Koala", list("2016" = 2, "2018" = 3))
  counts <- yearly_counts(clean, 2016:2018)
  expect_equal(counts$records, c(2, 0, 3))
})

test_that("a steadily growing count gives a positive trend", {
  growth <- round(100 * 1.2^(0:8))                  # +20% every year
  clean <- make_records(1, "Koala", setNames(as.list(growth), 2016:2024))
  trend <- fit_trend(yearly_counts(clean, 2016:2024))
  expect_equal(trend$change_per_year, 20, tolerance = 0.5)
  expect_lt(trend$ci_low, 20)
  expect_gt(trend$ci_high, 20)
  expect_lt(trend$p_value, 0.001)
})

test_that("a flat but noisy count gives no clear change after Holm adjustment", {
  noisy <- c(100, 140, 80, 120, 95, 130, 85, 115, 105)
  clean <- rbind(
    make_records(1, "Koala", setNames(as.list(noisy), 2016:2024)),
    make_records(2, "Platypus", setNames(as.list(rev(noisy)), 2016:2024))
  )
  trends <- trend_table(clean, 2016:2024)
  expect_equal(trends$verdict, c("No clear change", "No clear change"))
  expect_true(all(trends$p_adjusted >= trends$p_value))    # adjusting never makes p smaller
})

test_that("seasonality detects a summer peak and reports its size", {
  months <- c(rep(1, 60), rep(2, 50), rep(3:12, each = 5))
  clean <- data.frame(species_id = 1, common_name = "Whale shark", year = 2020, month = months, state = "WA")
  result <- seasonality_test(monthly_counts(clean))
  expect_equal(result$peak_month, "Jan")
  expect_equal(result$peak_share, 60 / 160)
  expect_lt(result$p_value, 0.001)
  expect_equal(result$strength, "large")
})

test_that("an even spread through the year has a negligible effect size", {
  months <- rep(1:12, times = round(DAYS_IN_MONTH * 10))
  clean <- data.frame(species_id = 1, common_name = "Koala", year = 2020, month = months, state = "QLD")
  expect_equal(seasonality_test(monthly_counts(clean))$strength, "negligible")
})

test_that("records without a state are left out of the state test", {
  clean <- rbind(
    make_records(1, "Koala", list("2020" = 30), state = "Queensland"),
    make_records(2, "Whale shark", list("2020" = 30), state = "Western Australia"),
    make_records(2, "Whale shark", list("2020" = 10), state = "Not recorded / at sea")
  )
  result <- state_association(clean)
  expect_equal(result$recordsUsed, 60)
  expect_equal(result$recordsWithoutState, 10)
  expect_equal(result$cramersV, 1)                 # each species in its own state
  expect_equal(result$mainStates[[1]]$state, "Queensland")
})

test_that("Fisher's test handles a group with no threatened species", {
  species <- data.frame(
    category = c("Mammal", "Mammal", "Mammal", "Bird", "Bird", "Fish"),
    iucn_status = c("CR", "EN", "LC", "LC", "NT", "VU")
  )
  result <- status_by_group_test(species)
  expect_equal(result$species, 6)
  expect_true(result$pValue > 0 && result$pValue <= 1)
  birds <- Filter(function(r) r$category == "Bird", result$table)[[1]]
  expect_equal(c(birds$threatened, birds$notThreatened), c(0, 2))
})

test_that("effect sizes are named with Cohen's cut-offs", {
  expect_equal(effect_strength(c(0.05, 0.2, 0.4, 0.7)), c("negligible", "small", "medium", "large"))
})