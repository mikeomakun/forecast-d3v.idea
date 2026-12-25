import * as THREE from "three";

export function createWeatherEffects(scene, {
  setRain,
  setCloudCover,
}) {
  // WEATHER STATE
  let targetStorm = 0;
  let currentStorm = 0;

  let targetSnow = 0;
  let currentSnow = 0;

  let targetVisibility = 420;
  let currentVisibility = 420;

  let windX = 0;
  let windZ = 0;

  // SNOWFALL
  const snowCount = 3500;

  const snowPositions = new Float32Array(snowCount * 3);
  const snowSizes = new Float32Array(snowCount);
  const snowSpeeds = new Float32Array(snowCount);
  const snowPhases = new Float32Array(snowCount);

  const snowGeometry = new THREE.IcosahedronGeometry(
    0.1,
    0
  );

  const snowMaterial = new THREE.MeshBasicMaterial({
    color: 0xe8f1fa,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  const snow = new THREE.InstancedMesh(
    snowGeometry,
    snowMaterial,
    snowCount
  );

  snow.count = 0;
  snow.frustumCulled = false;
  snow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const snowDummy = new THREE.Object3D();

  for (let i = 0; i < snowCount; i++) {
    const index = i * 3;

    snowPositions[index] = (Math.random() - 0.5) * 260;
    snowPositions[index + 1] = Math.random() * 100;
    snowPositions[index + 2] = -Math.random() * 220;

    snowSizes[i] = 0.45 + Math.random() * 1.1;
    snowSpeeds[i] = 2 + Math.random() * 5;
    snowPhases[i] = Math.random() * Math.PI * 2;
  }

  scene.add(snow);

  // LIGHTNING ILLUMINATION
  const lightningLight = new THREE.DirectionalLight(
    0xc9dcff,
    0
  );

  lightningLight.position.set(-40, 100, -100);
  scene.add(lightningLight);

  let nextFlash = 0;
  let flashAge = Infinity;
  let flashStrength = 0;
  let lightning = 0;

  function scheduleLightning() {
    nextFlash = 5 + Math.random() * 13;
  }

  scheduleLightning();

  // WEATHER INPUT
  function setWeather(weather) {
    if (!weather) return;

    const code = Number(weather.weather_code);
    const precipitation = Math.max(
      0,
      Number(weather.precipitation) || 0
    );

    const speed = Math.max(
      0,
      Number(weather.wind_speed_10m) || 0
    );

    const direction =
      Number(weather.wind_direction_10m) || 0;

    const isStorm = [95, 96, 99].includes(code);
    const isSnow = [71, 73, 75, 77, 85, 86].includes(code);

    setCloudCover(weather.cloud_cover ?? 0);

    // Thunderstorms can produce heavier rain.
    if (isStorm) {
      setRain(
        82,
        Math.max(precipitation, 5),
        speed,
        direction
      );
    } else {
      setRain(
        isSnow ? 0 : code,
        isSnow ? 0 : precipitation,
        speed,
        direction
      );
    }

    const stormWasActive = targetStorm > 0;

    targetStorm = isStorm ? 1 : 0;

    if (isStorm && !stormWasActive) {
      scheduleLightning();
    }

    if (!isStorm) {
      flashAge = Infinity;
      lightning = 0;
    }

    // Snow intensity depends on the WMO weather code.
    const snowIntensity = {
      71: 0.25,
      73: 0.55,
      75: 0.95,
      77: 0.35,
      85: 0.5,
      86: 1,
    };

    targetSnow = snowIntensity[code] ?? 0;

    // Wind direction is the direction it comes FROM.
    const radians = THREE.MathUtils.degToRad(
      direction + 180
    );

    const windStrength = THREE.MathUtils.clamp(
      speed / 60,
      0,
      1
    );

    windX = Math.sin(radians) * windStrength * 12;
    windZ = Math.cos(radians) * windStrength * 6;

    // Convert real-world visibility into scene fog distance.
    const visibility = Number(weather.visibility);

    targetVisibility = Number.isFinite(visibility)
      ? THREE.MathUtils.clamp(visibility / 20, 45, 420)
      : 420;

    if (code === 45) {
      targetVisibility = Math.min(targetVisibility, 100);
    }

    if (code === 48) {
      targetVisibility = Math.min(targetVisibility, 75);
    }

    if (isStorm) {
      targetVisibility = Math.min(targetVisibility, 240);
    }
  }

  function updateSnow(delta, elapsed) {
    currentSnow = THREE.MathUtils.damp(
      currentSnow,
      targetSnow,
      1.5,
      delta
    );

    if (currentSnow < 0.005) {
      snow.count = 0;
      snowMaterial.opacity = 0;
      return;
    }

    const activeCount = Math.floor(
      snowCount * currentSnow
    );

    snow.count = activeCount;
    snowMaterial.opacity = currentSnow * 0.8;

    for (let i = 0; i < activeCount; i++) {
      const index = i * 3;

      const sway = Math.sin(
        elapsed * 1.4 + snowPhases[i]
      ) * 1.8;

      snowPositions[index] += (windX + sway) * delta;
      snowPositions[index + 1] -= snowSpeeds[i] * delta;
      snowPositions[index + 2] += windZ * delta;

      // Recycle flakes that reach the ground.
      if (snowPositions[index + 1] < -4) {
        snowPositions[index] = (Math.random() - 0.5) * 260;
        snowPositions[index + 1] = 95 + Math.random() * 10;
        snowPositions[index + 2] = -Math.random() * 220;
      }

      // Wrap horizontal movement to keep snowfall distributed.
      if (snowPositions[index] > 130) {
        snowPositions[index] = -130;
      } else if (snowPositions[index] < -130) {
        snowPositions[index] = 130;
      }

      if (snowPositions[index + 2] > 0) {
        snowPositions[index + 2] = -220;
      } else if (snowPositions[index + 2] < -220) {
        snowPositions[index + 2] = 0;
      }

      snowDummy.position.set(
        snowPositions[index],
        snowPositions[index + 1],
        snowPositions[index + 2]
      );

      snowDummy.scale.setScalar(snowSizes[i]);
      snowDummy.updateMatrix();

      snow.setMatrixAt(i, snowDummy.matrix);
    }

    snow.instanceMatrix.needsUpdate = true;
  }

  function updateLightning(delta) {
    if (targetStorm > 0) {
      nextFlash -= delta;

      if (nextFlash <= 0) {
        flashAge = 0;
        flashStrength = 0.7 + Math.random() * 0.3;
        scheduleLightning();
      }
    }

    flashAge += delta;

    // A quick initial flash followed by a weaker second pulse.
    const primary = Math.exp(-flashAge * 18);

    const secondary = flashAge > 0.12
      ? Math.exp(-(flashAge - 0.12) * 24) * 0.45
      : 0;

    lightning = Math.min(
      1,
      (primary + secondary) * flashStrength
    ) * currentStorm;

    lightningLight.intensity = lightning * 5;
  }

  function update(delta, elapsed) {
    currentStorm = THREE.MathUtils.damp(
      currentStorm,
      targetStorm,
      0.65,
      delta
    );

    currentVisibility = THREE.MathUtils.damp(
      currentVisibility,
      targetVisibility,
      0.8,
      delta
    );

    scene.fog.near = Math.min(
      80,
      currentVisibility * 0.2
    );

    scene.fog.far = currentVisibility;

    updateSnow(delta, elapsed);
    updateLightning(delta);

    return {
      storm: currentStorm,
      lightning,
    };
  }

  function destroy() {
    scene.remove(snow);
    scene.remove(lightningLight);

    snowGeometry.dispose();
    snowMaterial.dispose();
  }

  return {
    setWeather,
    update,
    destroy,
  };
}