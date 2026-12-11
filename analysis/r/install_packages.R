# Install the R packages WildTrack's analysis needs (run once):
#   Rscript analysis/r/install_packages.R
# MASS comes with R, so it isn't listed. Already-installed packages are skipped.
needed <- c("dplyr", "tidyr", "ggplot2", "jsonlite", "testthat")
missing <- needed[!vapply(needed, requireNamespace, logical(1), quietly = TRUE)]
if (length(missing) > 0) {
  install.packages(missing, repos = "https://cloud.r-project.org")
} else {
  cat("All packages already installed.\n")
}
for (p in c(needed, "MASS")) cat(sprintf("%-10s %s\n", p, as.character(packageVersion(p))))