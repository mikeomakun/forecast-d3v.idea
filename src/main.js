
import "cesium/Build/Cesium/Widgets/widgets.css";
import "./style.css";

import {
  Ion,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  Cartographic,
  Math as CesiumMath,
} from "cesium";

import { initializeGlobe } from "./globe/cesiumViewer.js";
import { setupLocationSearch } from "./locations/locationSearch.js";
import { createEnvironmentRenderer } from "./environment/environmentRenderer.js";

const loadingElement = document.querySelector("#loading");
const errorElement = document.querySelector("#error-message");
const coordinatesElement = document.querySelector("#coordinates");

const cesiumContainer = document.querySelector("#cesiumContainer");
const environmentContainer = document.querySelector(
  "#environmentContainer"
);

let environment;

async function startForecast() {
  const accessToken = import.meta.env.VITE_CESIUM_ION_TOKEN;

  if (!accessToken) {
    throw new Error(
      "Cesium access token is missing. Check your .env.local file."
    );
  }

  Ion.defaultAccessToken = accessToken;

  const viewer = await initializeGlobe("cesiumContainer");

  const clickHandler = new ScreenSpaceEventHandler(viewer.canvas);

  clickHandler.setInputAction((movement) => {
    const ray = viewer.camera.getPickRay(movement.position);

    if (!ray) return;

    const position = viewer.scene.globe.pick(ray, viewer.scene);

    if (!position) return;

    const cartographic = Cartographic.fromCartesian(position);

    const latitude = CesiumMath.toDegrees(cartographic.latitude);
    const longitude = CesiumMath.toDegrees(cartographic.longitude);

    coordinatesElement.textContent =
      `${latitude.toFixed(3)}° LAT / ${longitude.toFixed(3)}° LON`;
  }, ScreenSpaceEventType.LEFT_CLICK);

  // Initialize the environment behind the globe.
  environmentContainer.hidden = false;
  environmentContainer.classList.add("is-hidden");

  environment = createEnvironmentRenderer(environmentContainer);

  window.forecastEnvironment = environment;

  function showGlobe() {
    cesiumContainer.classList.remove("is-hidden");
    environmentContainer.classList.remove("is-visible");
    environmentContainer.classList.add("is-hidden");
  }

  function showEnvironment() {
    environmentContainer.classList.remove("is-hidden");
    environmentContainer.classList.add("is-visible");

    cesiumContainer.classList.add("is-hidden");
  }

  setupLocationSearch(viewer, environment, {
    showGlobe,
    showEnvironment,
  });

  loadingElement.classList.add("hidden");

  console.info("FORECAST globe initialized successfully.");
  console.info("FORECAST Three.js environment initialized successfully.");

  window.addEventListener("beforeunload", () => {
    clickHandler.destroy();
    environment?.destroy();
    viewer.destroy();
  });
}

startForecast().catch((error) => {
  console.error("FORECAST initialization failed:", error);

  environment?.destroy();

  loadingElement.classList.add("hidden");
  errorElement.hidden = false;
  errorElement.textContent = error.message;
});
