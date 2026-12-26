import {
  ArcElement,
  CategoryScale,
  Chart,
  LinearScale,
  LineController,
  LineElement,
  LogarithmicScale,
  PieController,
  PointElement,
  Tooltip,
} from 'chart.js';

// only what our two kinds of charts use: the rest stays out of the bundle
Chart.register(
  ArcElement,
  CategoryScale,
  LinearScale,
  LineController,
  LineElement,
  LogarithmicScale,
  PieController,
  PointElement,
  Tooltip,
);

Chart.defaults.font.family =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif, "Apple Color Emoji"';
Chart.defaults.color = '#666666';
Chart.defaults.borderColor = '#e7e7e7';

export { Chart as ChartJs };
