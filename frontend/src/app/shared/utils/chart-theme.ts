import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from 'chart.js';

/*
 * Chart.js is "tree-shakeable": we register only the pieces we use,
 * so unused chart types are left out of the bundle.
 */
let registered = false;

export function setupCharts(): void {
  if (registered) return; // run once, however many charts are created
  Chart.register(
    DoughnutController, ArcElement,               // doughnut charts
    BarController, BarElement,                    // bar charts
    LineController, LineElement, PointElement,    // line charts (Day 10 analytics)
    CategoryScale, LinearScale,                   // x/y axes
    Tooltip, Legend,                              // hover tooltips + legend
  );

  // Match the site's typography and colours
  Chart.defaults.font.family = cssVar('--font-body') || 'Inter, system-ui, sans-serif';
  Chart.defaults.color = cssVar('--color-text-muted') || '#55584f';
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
  Chart.defaults.plugins.tooltip.backgroundColor = cssVar('--color-forest-deep') || '#142a18';
  Chart.defaults.plugins.tooltip.padding = 10;
  Chart.defaults.plugins.tooltip.cornerRadius = 8;
  registered = true;
}

/**
 * Read a design token from styles.css, e.g. cssVar('--status-cr') -> '#9b2c2c'.
 * Charts draw on <canvas>, which can't use CSS variables directly, so we look them up.
 */
export function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}