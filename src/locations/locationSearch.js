
import { flyToLocation } from "../globe/globeControls.js";

import { getWeather } from "../weather/weatherApi.js";

import {
  renderWeatherDashboard,
  setWeatherLoading,
  showWeatherError,
} from "../ui/dashboard.js";

const GEOCODING_URL =
  "https://geocoding-api.open-meteo.com/v1/search";

export function setupLocationSearch(
  viewer,
  environment,
  transitions = {}
) {
  const showGlobe = transitions.showGlobe ?? (() => {});
  const showEnvironment =
    transitions.showEnvironment ?? (() => {});

  const form = document.querySelector("#location-search");
  const input = document.querySelector("#location-input");
  const clearButton = document.querySelector("#clear-search");
  const button = document.querySelector("#search-button");
  const resultsContainer = document.querySelector("#search-results");
  const status = document.querySelector("#search-status");
  const coordinates = document.querySelector("#coordinates");

  if (!form || !input || !button || !resultsContainer || !status) {
    console.error("Location search elements could not be found.");
    return;
  }

  let weatherRequestId = 0;

  function setStatus(message) {
    status.textContent = message;
  }

  function clearResults() {
    resultsContainer.replaceChildren();
  }

  function updateClearButton() {
  if (clearButton) {
    clearButton.hidden = input.value.length === 0;
  }
}

input.addEventListener("input", updateClearButton);

clearButton?.addEventListener("click", () => {
  input.value = "";
  weatherRequestId++;

  clearResults();
  updateClearButton();
  setStatus("");
  showGlobe();

  input.focus();
});

updateClearButton();

  async function selectLocation(location) {
    const requestId = ++weatherRequestId;

    // Reveal the globe before starting a new location flight.
    showGlobe();

    const flightPromise = flyToLocation(viewer, location);

    coordinates.textContent =
      `${location.latitude.toFixed(3)}° LAT / ` +
      `${location.longitude.toFixed(3)}° LON`;

    input.value = location.name;
updateClearButton();
clearResults();

    const locationName = [
      location.name,
      location.admin1,
      location.country,
    ].filter(Boolean).join(", ");

    setStatus(`Loading weather for ${locationName}...`);
    setWeatherLoading(locationName);

    try {
      // Wait for both the camera flight and weather data.
      const [flightCompleted, weather] = await Promise.all([
        flightPromise,
        getWeather(location.latitude, location.longitude),
      ]);

      // Ignore responses belonging to an older selection.
      if (requestId !== weatherRequestId) return;

      renderWeatherDashboard(location, weather);

      if (environment && weather.current) {
        environment.setWeather(weather.current);

        // Convert the selected location's local time to UTC.
        const utcTimestamp =
          Date.parse(`${weather.current.time}Z`) -
          weather.utc_offset_seconds * 1000;

        const selectedUtcTime = new Date(utcTimestamp);

        environment.setSunPosition(
          location.latitude,
          location.longitude,
          selectedUtcTime
        );
      }

      // Only transition when the camera completed successfully.
      if (flightCompleted) {
        showEnvironment();
      }

      setStatus(`Weather loaded for ${locationName}.`);

      console.info("FORECAST weather loaded successfully.", {
        location: locationName,
        coordinates: {
          latitude: location.latitude,
          longitude: location.longitude,
        },
        cameraFlightCompleted: flightCompleted,
      });
    } catch (error) {
      if (requestId !== weatherRequestId) return;

      console.error("Location selection failed:", error);

      showWeatherError(
        "Unable to retrieve weather data. Please check your connection and try again."
      );

      setStatus("Weather data unavailable.");
    }
  }

  function renderResults(locations) {
    clearResults();

    locations.forEach((location) => {
      const resultButton = document.createElement("button");
      resultButton.type = "button";
      resultButton.className = "search-result";

      const name = document.createElement("span");
      name.className = "result-name";
      name.textContent = location.name;

      const details = document.createElement("span");
      details.className = "result-details";
      details.textContent = [
        location.admin1,
        location.country,
      ].filter(Boolean).join(", ");

      resultButton.append(name, details);

      resultButton.addEventListener("click", () => {
        selectLocation(location);
      });

      resultsContainer.appendChild(resultButton);
    });
  }

  async function searchLocations(query) {
    clearResults();
    setStatus("Searching locations...");
    button.disabled = true;

    try {
      const url = new URL(GEOCODING_URL);

      url.search = new URLSearchParams({
        name: query,
        count: "6",
        language: "en",
        format: "json",
      });

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(
          `Geocoding service returned ${response.status}.`
        );
      }

      const data = await response.json();
      const locations = data.results ?? [];

      if (locations.length === 0) {
        setStatus("No matching locations found. Try another search.");
        return;
      }

      renderResults(locations);
      setStatus(`${locations.length} matching locations found.`);
    } catch (error) {
      console.error("Location search failed:", error);

      setStatus(
        "Unable to search locations. Check your connection and try again."
      );
    } finally {
      button.disabled = false;
    }
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const query = input.value.trim();

    if (query.length < 2) {
      setStatus("Enter at least two characters.");
      return;
    }

    searchLocations(query);
  });
}
