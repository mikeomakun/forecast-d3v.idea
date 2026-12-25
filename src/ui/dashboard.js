
import { getWeatherDescription } from "../weather/weatherApi.js";

const dashboard = document.querySelector("#weather-panel");

function formatNumber(value, suffix = "") {
  return Number.isFinite(value) ? `${Math.round(value)}${suffix}` : "—";
}

function formatTime(value) {
  if (!value) return "—";

  return new Date(value).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDay(value) {
  return new Date(`${value}T12:00:00`).toLocaleDateString([], {
    weekday: "short",
  });
}

function getWindDirection(degrees) {
  if (!Number.isFinite(degrees)) return "—";

  const directions = [
    "N", "NE", "E", "SE",
    "S", "SW", "W", "NW",
  ];

  return directions[Math.round(degrees / 45) % 8];
}

function getCurrentVisibility(data) {
  const times = data.hourly.time;
  const values = data.hourly.visibility;

  if (!times || !values) return null;

  const currentTime = new Date(data.current.time).getTime();

  let closestIndex = 0;
  let smallestDifference = Infinity;

  times.forEach((time, index) => {
    const difference = Math.abs(
      new Date(time).getTime() - currentTime
    );

    if (difference < smallestDifference) {
      smallestDifference = difference;
      closestIndex = index;
    }
  });

  return values[closestIndex];
}

function createMetricIcon(path) {
  return `
    <svg viewBox="0 0 24 24" fill="none"
      aria-hidden="true" class="metric-icon">
      ${path}
    </svg>
  `;
}

function renderMetrics(current, visibility) {
  const metrics = [
    {
      label: "Feels like",
      value: formatNumber(current.apparent_temperature, "°C"),
      icon: createMetricIcon(`
        <path d="M14 14.5V5a2 2 0 0 0-4 0v9.5a4 4 0 1 0 4 0Z"
          stroke="currentColor" stroke-width="1.6"/>
      `),
    },
    {
      label: "Humidity",
      value: formatNumber(current.relative_humidity_2m, "%"),
      icon: createMetricIcon(`
        <path d="M12 3s-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11Z"
          stroke="currentColor" stroke-width="1.6"/>
      `),
    },
    {
      label: "Wind speed",
      value: formatNumber(current.wind_speed_10m, " km/h"),
      icon: createMetricIcon(`
        <path d="M3 8h13a2.5 2.5 0 1 0-2.5-2.5M2 12h17a2.5 2.5 0 1 1-2.5 2.5M4 16h9"
          stroke="currentColor" stroke-width="1.6"
          stroke-linecap="round"/>
      `),
    },
    {
      label: "Wind direction",
      value: getWindDirection(current.wind_direction_10m),
      icon: createMetricIcon(`
        <path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"
          stroke="currentColor" stroke-width="1.4"
          stroke-linecap="round"/>
      `),
    },
    {
      label: "Pressure",
      value: formatNumber(current.surface_pressure, " hPa"),
      icon: createMetricIcon(`
        <circle cx="12" cy="12" r="9"
          stroke="currentColor" stroke-width="1.6"/>
        <path d="M12 7v5l3 2"
          stroke="currentColor" stroke-width="1.6"
          stroke-linecap="round"/>
      `),
    },
    {
      label: "Visibility",
      value: Number.isFinite(visibility)
        ? `${(visibility / 1000).toFixed(1)} km`
        : "—",
      icon: createMetricIcon(`
        <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"
          stroke="currentColor" stroke-width="1.6"/>
        <circle cx="12" cy="12" r="2.5"
          stroke="currentColor" stroke-width="1.6"/>
      `),
    },
  ];

  return metrics.map((metric) => `
    <article class="weather-metric">
      <div class="metric-heading">
        ${metric.icon}
        <span class="metric-label">${metric.label}</span>
      </div>
      <strong class="metric-value">${metric.value}</strong>
    </article>
  `).join("");
}

function renderHourly(hourly, currentTime) {
  const currentTimestamp = new Date(currentTime).getTime();

  const startIndex = hourly.time.findIndex(
    (time) => new Date(time).getTime() >= currentTimestamp
  );

  const start = Math.max(0, startIndex);

  return hourly.time.slice(start, start + 12).map((time, offset) => {
    const index = start + offset;

    return `
      <article class="forecast-item hourly-item">
        <span class="forecast-time">${formatTime(time)}</span>
        <strong class="forecast-temperature">
          ${formatNumber(hourly.temperature_2m[index], "°")}
        </strong>
        <span class="forecast-rain">
          ${formatNumber(hourly.precipitation_probability[index], "%")} rain
        </span>
      </article>
    `;
  }).join("");
}

function renderDaily(daily) {
  return daily.time.map((date, index) => `
    <article class="forecast-item daily-item">
      <span class="daily-day">${formatDay(date)}</span>
      <strong class="daily-condition">
        ${getWeatherDescription(daily.weather_code[index])}
      </strong>
      <strong class="daily-temperature">
        ${formatNumber(daily.temperature_2m_max[index], "°")}
        <span>/</span>
        ${formatNumber(daily.temperature_2m_min[index], "°")}
      </strong>
      <span class="daily-rain">
        ${formatNumber(daily.precipitation_probability_max[index], "%")} rain
      </span>
    </article>
  `).join("");
}

export function setWeatherLoading(locationName) {
  if (!dashboard) return;

  dashboard.hidden = false;
  dashboard.replaceChildren();

  const message = document.createElement("p");
  message.className = "weather-message";
  message.textContent = `Loading weather for ${locationName}...`;

  dashboard.appendChild(message);
}

export function showWeatherError(message) {
  if (!dashboard) return;

  dashboard.hidden = false;
  dashboard.replaceChildren();

  const error = document.createElement("p");
  error.className = "weather-message";
  error.textContent = message;

  dashboard.appendChild(error);
}

export function renderWeatherDashboard(location, data) {
  if (!dashboard) return;

  const current = data.current;
  const visibility = getCurrentVisibility(data);

  dashboard.hidden = false;

  dashboard.innerHTML = `
    <header class="weather-header">
      <div class="weather-header-copy">
        <p class="weather-eyebrow">
          LOCAL ATMOSPHERIC CONDITIONS
        </p>

        <h2 id="weather-location"></h2>

        <p class="weather-updated">
          <span class="status-dot"></span>
          Updated ${formatTime(current.time)}
        </p>
      </div>
    </header>

    <section class="weather-hero">
      <div class="weather-hero-main">
        <p class="weather-hero-label">CURRENT CONDITIONS</p>

        <div class="current-temperature">
          ${formatNumber(current.temperature_2m, "°")}
          <span>C</span>
        </div>

        <p class="weather-description">
          ${getWeatherDescription(current.weather_code)}
        </p>

        <span class="weather-day-state">
          ${current.is_day ? "Daytime" : "Nighttime"}
        </span>
      </div>
    </section>

    <section class="dashboard-section">
      <div class="section-heading">
        <div>
          <p class="section-overline">ATMOSPHERE</p>
          <h3>Weather conditions</h3>
        </div>
      </div>

      <div class="weather-metrics">
        ${renderMetrics(current, visibility)}
      </div>
    </section>

    <section class="dashboard-section forecast-section">
      <div class="section-heading">
        <div>
          <p class="section-overline">COMING UP</p>
          <h3>Hourly forecast</h3>
        </div>

        <span class="section-hint">Next 12 hours</span>
      </div>

      <div class="forecast-list">
        ${renderHourly(data.hourly, current.time)}
      </div>
    </section>

    <section class="dashboard-section forecast-section">
      <div class="section-heading">
        <div>
          <p class="section-overline">THE WEEK AHEAD</p>
          <h3>7-day forecast</h3>
        </div>
      </div>

      <div class="forecast-list daily-list">
        ${renderDaily(data.daily)}
      </div>
    </section>
  `;

  dashboard.querySelector("#weather-location").textContent =
    [location.name, location.admin1, location.country]
      .filter(Boolean)
      .join(", ");
}
