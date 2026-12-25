
import * as THREE from "three";
import { createWeatherEffects } from "./weatherEffects.js";
import { Sky } from "three/addons/objects/Sky.js";

export function createEnvironmentRenderer(container) {
  if (!container) {
    throw new Error("Environment container was not found.");
  }

  const scene = new THREE.Scene();
  
  // ATMOSPHERIC DISTANCE FOG
  scene.fog = new THREE.Fog(
  0xb8c8c6,
  80,
  420
);

  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const camera = new THREE.PerspectiveCamera(
    65,
    width / height,
    0.1,
    1000000
  );

  camera.position.set(0, 1.7, 8);
  camera.lookAt(0, 4.8, 0);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.15;

  container.appendChild(renderer.domElement);

  // ATMOSPHERIC SKY
  const sky = new Sky();
  sky.scale.setScalar(450000);

  const uniforms = sky.material.uniforms;

  uniforms["rayleigh"].value = 0.8;
  uniforms["mieCoefficient"].value = 0.0005;
  uniforms["mieDirectionalG"].value = 0.75;

  const sunPosition = new THREE.Vector3();

  sunPosition.setFromSphericalCoords(
    1,
    THREE.MathUtils.degToRad(80.9),
    THREE.MathUtils.degToRad(180)
  );

  uniforms["sunPosition"].value.copy(sunPosition);

  scene.add(sky);

  // LANDSCAPE LAYERS
  // 3D LANDSCAPE
  const landscapeObjects = [];

  // Deterministic noise for natural elevation variation
  function terrainNoise(x, z) {
    const hash = (a, b) => {
      const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
      return n - Math.floor(n);
    };

    const ix = Math.floor(x);
    const iz = Math.floor(z);

    const fx = x - ix;
    const fz = z - iz;

    const u = fx * fx * (3 - 2 * fx);
    const v = fz * fz * (3 - 2 * fz);

    const a = hash(ix, iz);
    const b = hash(ix + 1, iz);
    const c = hash(ix, iz + 1);
    const d = hash(ix + 1, iz + 1);

    return (
      a * (1 - u) * (1 - v) +
      b * u * (1 - v) +
      c * (1 - u) * v +
      d * u * v
    );
  }

  const terrainGeometry = new THREE.PlaneGeometry(
    1200,
    700,
    240,
    140
  );

  terrainGeometry.rotateX(-Math.PI / 2);
  terrainGeometry.translate(0, 0, -355);

  const vertices = terrainGeometry.attributes.position;
  const terrainColors = [];

 // Vegetation and exposed soil palette
// Vegetation and exposed soil palette
const lowColor = new THREE.Color(0x456b32);
const highColor = new THREE.Color(0x8aaa55);

const dryGrassColor = new THREE.Color(0xc0a66a);
const soilColor = new THREE.Color(0x8a5c3b);

const surfaceColor = new THREE.Color();

  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i);
    const z = vertices.getZ(i);

    const distance = THREE.MathUtils.clamp(
      -z / 350,
      0,
      1
    );

    const broad = terrainNoise(x * 0.008, z * 0.008);
    const medium = terrainNoise(x * 0.025, z * 0.025);
    const fine = terrainNoise(x * 0.08, z * 0.08);

    const elevation =
      -4 +
      broad * 28 * distance +
      medium * 7 * distance +
      fine * 1.2 * distance;

    vertices.setY(i, elevation);

   // Base vegetation colour
// Base vegetation colour
surfaceColor.copy(lowColor).lerp(
  highColor,
  broad * 0.65 + medium * 0.35
);

// Broad dry grass patches
const dryPatch = terrainNoise(
  x * 0.012 + 40,
  z * 0.012 + 70
);

const dryStrength = THREE.MathUtils.smoothstep(
  dryPatch,
  0.38,
  0.68
);

surfaceColor.lerp(
  dryGrassColor,
  dryStrength * 0.85
);

// Smaller exposed soil patches
const soilPatch = terrainNoise(
  x * 0.035 + 120,
  z * 0.035 + 30
);

const soilStrength = THREE.MathUtils.smoothstep(
  soilPatch,
  0.48,
  0.75
);

surfaceColor.lerp(
  soilColor,
  soilStrength * 0.8
);

// Store final vertex colour
// Store the final vertex colour
terrainColors.push(
  surfaceColor.r,
  surfaceColor.g,
  surfaceColor.b
);
  }

  terrainGeometry.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(terrainColors, 3)
  );

  vertices.needsUpdate = true;
  terrainGeometry.computeVertexNormals();

 // PROCEDURAL TERRAIN SURFACE
const textureSize = 256;
const textureData = new Uint8Array(
  textureSize * textureSize * 4
);

for (let y = 0; y < textureSize; y++) {
  for (let x = 0; x < textureSize; x++) {
    const index = (y * textureSize + x) * 4;

    const grain =
      Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;

    const noise = grain - Math.floor(grain);

    const variation = Math.round(215 + noise * 40);

    textureData[index] = variation;
    textureData[index + 1] = variation;
    textureData[index + 2] = variation;
    textureData[index + 3] = 255;
  }
}

const terrainTexture = new THREE.DataTexture(
  textureData,
  textureSize,
  textureSize,
  THREE.RGBAFormat
);

terrainTexture.wrapS = THREE.RepeatWrapping;
terrainTexture.wrapT = THREE.RepeatWrapping;

terrainTexture.repeat.set(36, 21);

terrainTexture.magFilter = THREE.LinearFilter;
terrainTexture.minFilter = THREE.LinearMipmapLinearFilter;

terrainTexture.generateMipmaps = true;
terrainTexture.needsUpdate = true;

const terrainMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  map: terrainTexture,
  roughness: 1,
  metalness: 0,
});

  const terrain = new THREE.Mesh(
    terrainGeometry,
    terrainMaterial
  );

  scene.add(terrain);

  landscapeObjects.push({
    geometry: terrainGeometry,
    material: terrainMaterial,
  });


  // PROCEDURAL GRASS
  const grassCapacity = 14000;

  
  // PROCEDURAL GRASS GEOMETRY
  const grassGeometry = new THREE.BufferGeometry();

  const bladePositions = [];
  const bladeIndices = [];
  const bladeColors = [];

  const bladeSegments = 5;
  const bladeWidth = 0.75;
  const bladeHeight = 4.8;

  for (let side = 0; side < 2; side++) {
    const direction = side * Math.PI / 2;
    const baseIndex = bladePositions.length / 3;

    for (let i = 0; i <= bladeSegments; i++) {
      const t = i / bladeSegments;

      const width = bladeWidth * (1 - t) ** 0.85;
      const curve = Math.sin(t * Math.PI * 0.65) * 0.65;

      const centerX = Math.sin(direction) * curve;
      const centerZ = Math.cos(direction) * curve;

      const height = bladeHeight * t;

      bladePositions.push(
        centerX - Math.cos(direction) * width * 0.5,
        height,
        centerZ + Math.sin(direction) * width * 0.5
      );

      bladePositions.push(
        centerX + Math.cos(direction) * width * 0.5,
        height,
        centerZ - Math.sin(direction) * width * 0.5
      );

      bladeColors.push(
        0.65 - t * 0.25,
        0.85 - t * 0.15,
        0.45 - t * 0.12,
        0.65 - t * 0.25,
        0.85 - t * 0.15,
        0.45 - t * 0.12
      );

      if (i < bladeSegments) {
        const a = baseIndex + i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;

        bladeIndices.push(a, c, b, b, c, d);
      }
    }
  }

  grassGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(bladePositions, 3)
  );

  grassGeometry.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(bladeColors, 3)
  );

  grassGeometry.setIndex(bladeIndices);
  grassGeometry.computeVertexNormals();


  grassGeometry.computeVertexNormals();

const grassMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  side: THREE.DoubleSide,
  roughness: 0.9,
  metalness: 0,
});

  const grass = new THREE.InstancedMesh(
    grassGeometry,
    grassMaterial,
    grassCapacity
  );

  grass.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const grassColor = new THREE.Color();

  let grassCount = 0;
  let randomSeed = 92741;

  function random() {
    randomSeed = (randomSeed * 16807) % 2147483647;
    return (randomSeed - 1) / 2147483646;
  }

  function getTerrainHeight(x, z) {
    const distance = THREE.MathUtils.clamp(-z / 350, 0, 1);

    const broad = terrainNoise(x * 0.008, z * 0.008);
    const medium = terrainNoise(x * 0.025, z * 0.025);
    const fine = terrainNoise(x * 0.08, z * 0.08);

    return (
      -4 +
      broad * 28 * distance +
      medium * 7 * distance +
      fine * 1.2 * distance
    );
  }

  // Distribute grass across suitable vegetation regions.
  for (let i = 0; i < 36000; i++) {
    const x = (random() - 0.5) * 1080;
    const z = -10 - random() * 680;

    const dryPatch = terrainNoise(
      x * 0.012 + 40,
      z * 0.012 + 70
    );

    const soilPatch = terrainNoise(
      x * 0.035 + 120,
      z * 0.035 + 30
    );

    // Keep exposed soil areas relatively clear.
    if (dryPatch > 0.67 || soilPatch > 0.78) {
      continue;
    }

    if (random() > 0.55) continue;

    const elevation = getTerrainHeight(x, z);

    dummy.position.set(x, elevation + 0.04, z);

    dummy.rotation.set(
      0,
      random() * Math.PI,
      0
    );

    const scale = 0.65 + random() * 0.85;

    dummy.scale.setScalar(scale);
    dummy.updateMatrix();

    grass.setMatrixAt(grassCount, dummy.matrix);

    // Slightly different shades of natural green.
    grassColor.setHSL(
      0.25 + random() * 0.035,
      0.5 + random() * 0.2,
      0.32 + random() * 0.1
    );

    grass.setColorAt(grassCount, grassColor);

    grassCount++;

    if (grassCount >= grassCapacity) break;
  }

  grass.count = grassCount;
  grass.instanceMatrix.needsUpdate = true;

  if (grass.instanceColor) {
    grass.instanceColor.needsUpdate = true;
  }

  scene.add(grass);

  landscapeObjects.push({
    geometry: grassGeometry,
    material: grassMaterial,
  });


  // Atmospheric lighting for the terrain
  const ambientLight = new THREE.HemisphereLight(
     0xe8f0df,
  0x89916b,
  2.0
  );

  scene.add(ambientLight);

  const sunlight = new THREE.DirectionalLight(
    0xffe5bb,
    2.5
  );

  sunlight.position.copy(sunPosition).multiplyScalar(100);

  scene.add(sunlight);

    // NIGHT-TIME MOONLIGHT

  const moonlight = new THREE.DirectionalLight(
    0x9eb9e8,
    0
  );

  moonlight.position.copy(sunPosition).multiplyScalar(-100);

  scene.add(moonlight);

  let targetMoonIntensity = 0;
  let targetDaylight = 0.55;

  const targetFogColor = new THREE.Color(0xb8c8c6);
  const nightFogColor = new THREE.Color(0x26354a);
  const dayFogColor = new THREE.Color(0xb8c8c6);

  const nightSkyColor = new THREE.Color(0x899bb8);
  const daySkyColor = new THREE.Color(0xe8f0df);

  const nightGroundColor = new THREE.Color(0x343c50);
  const dayGroundColor = new THREE.Color(0x89916b);

// These must come AFTER the day colors are initialized.
const targetHemisphereSkyColor = daySkyColor.clone();
const targetHemisphereGroundColor = dayGroundColor.clone();

    // TARGET SUN POSITION AND ATMOSPHERIC LIGHTING

  const targetSunPosition = sunPosition.clone();
  const targetSunColor = new THREE.Color(0xffe5bb);

  let targetSunIntensity = sunlight.intensity;
  let targetAmbientIntensity = ambientLight.intensity;



  // WEATHER-DRIVEN RAIN PARTICLE SYSTEM


  // WEATHER-DRIVEN RAIN STREAK SYSTEM

  const rainCount = 6000;

  const rainPositions = new Float32Array(rainCount * 3);
  const rainLengths = new Float32Array(rainCount);
  const rainWidths = new Float32Array(rainCount);
  const rainSpeeds = new Float32Array(rainCount);

  const rainGeometry = new THREE.CylinderGeometry(
    0.012,
    0.035,
    1,
    5,
    1
  );

  const rainMaterial = new THREE.MeshBasicMaterial({
    color: 0xc8ddeb,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  });

  const rain = new THREE.InstancedMesh(
    rainGeometry,
    rainMaterial,
    rainCount
  );

  rain.frustumCulled = false;
  rain.count = 0;
  rain.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const rainDummy = new THREE.Object3D();

  for (let i = 0; i < rainCount; i++) {
    const index = i * 3;

    rainPositions[index] = (Math.random() - 0.5) * 260;
    rainPositions[index + 1] = Math.random() * 130;
    rainPositions[index + 2] = -Math.random() * 300;

    // Natural variation between individual droplets.
    rainLengths[i] = 1.4 + Math.random() * 2.1;
    rainWidths[i] = 0.75 + Math.random() * 0.65;
    rainSpeeds[i] = 55 + Math.random() * 35;
  }

  scene.add(rain);

  let targetRainIntensity = 0;
  let currentRainIntensity = 0;

  let targetWindX = 0;
  let targetWindZ = 0;

  function setRain(
    weatherCode,
    precipitation,
    windSpeed,
    windDirection
  ) {
    const code = Number(weatherCode);
    const amount = Math.max(0, Number(precipitation) || 0);
    const speed = Math.max(0, Number(windSpeed) || 0);
    const direction = Number(windDirection) || 0;

    let intensity = 0;

    if (code === 51 || code === 56) intensity = 0.12;
    else if (code === 53 || code === 57) intensity = 0.22;
    else if (code === 55) intensity = 0.35;
    else if (code === 61 || code === 66) intensity = 0.3;
    else if (code === 63) intensity = 0.55;
    else if (code === 65 || code === 67) intensity = 0.9;
    else if (code === 80) intensity = 0.4;
    else if (code === 81) intensity = 0.65;
    else if (code === 82) intensity = 1;

    if (amount > 0) {
      intensity = Math.max(
        intensity,
        THREE.MathUtils.clamp(amount / 5, 0, 1)
      );
    }

    targetRainIntensity = intensity;

    // Wind direction is the direction the wind comes FROM.
    const windRadians = THREE.MathUtils.degToRad(
      direction + 180
    );

    const windStrength = THREE.MathUtils.clamp(
      speed / 60,
      0,
      1
    );

    targetWindX = Math.sin(windRadians) * windStrength * 22;
    targetWindZ = Math.cos(windRadians) * windStrength * 10;
  }

  function updateRain(delta) {
    currentRainIntensity = THREE.MathUtils.damp(
      currentRainIntensity,
      targetRainIntensity,
      1.8,
      delta
    );

    rainMaterial.opacity = currentRainIntensity * 0.58;

    const activeCount = Math.floor(
      rainCount * currentRainIntensity
    );

    rain.count = activeCount;

    if (activeCount === 0) return;

    // Faster rain and stronger wind produce more pronounced streaks.
    const fallSpeed = 75 + currentRainIntensity * 85;

    const tilt = Math.atan2(
      targetWindX,
      fallSpeed
    );

    for (let i = 0; i < activeCount; i++) {
      const index = i * 3;

      rainPositions[index] += targetWindX * delta;
      rainPositions[index + 1] -=
        (fallSpeed + rainSpeeds[i] * 0.35) * delta;
      rainPositions[index + 2] += targetWindZ * delta;

      // Recycle droplets once they pass below the landscape.
      if (rainPositions[index + 1] < -5) {
        rainPositions[index] = (Math.random() - 0.5) * 260;
        rainPositions[index + 1] = 115 + Math.random() * 20;
        rainPositions[index + 2] = -Math.random() * 300;
      }

      rainDummy.position.set(
        rainPositions[index],
        rainPositions[index + 1],
        rainPositions[index + 2]
      );

      rainDummy.rotation.set(0, 0, -tilt);

      rainDummy.scale.set(
        rainWidths[i],
        rainLengths[i],
        rainWidths[i]
      );

      rainDummy.updateMatrix();
      rain.setMatrixAt(i, rainDummy.matrix);
    }

    rain.instanceMatrix.needsUpdate = true;
  }



  // PROCEDURAL CLOUD SYSTEM
  // PROCEDURAL ATMOSPHERIC CLOUD SYSTEM
  // Three animated shader-based cloud layers.

  const cloudLayers = [];

  const cloudVertexShader = `
    varying vec2 vUv;

    void main() {
      vUv = uv;

      gl_Position = projectionMatrix *
        modelViewMatrix *
        vec4(position, 1.0);
    }
  `;

  const cloudFragmentShader = `
    uniform float uTime;
    uniform float uCoverage;
    uniform float uScale;
    uniform float uOpacity;
    uniform float uWindSpeed;
    uniform float uSeed;
    uniform vec3 uSunDirection;
    uniform vec3 uSunColor;
    uniform float uDaylight;
    uniform float uStorm;
    uniform float uLightning;

    varying vec2 vUv;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);

      f = f * f * (3.0 - 2.0 * f);

      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));

      return mix(
        mix(a, b, f.x),
        mix(c, d, f.x),
        f.y
      );
    }

    float fbm(vec2 p) {
      float value = 0.0;
      float amplitude = 0.5;

      for (int i = 0; i < 5; i++) {
        value += noise(p) * amplitude;
        p *= 2.02;
        amplitude *= 0.5;
      }

      return value;
    }

      float cloudShape(vec2 p) {
        // Determine the type of cloud structure from coverage.
        float overcast = smoothstep(0.68, 0.92, uCoverage);
        float scattered = 1.0 - smoothstep(0.18, 0.42, uCoverage);

        // Break up low-coverage clouds into smaller formations.
        vec2 scatteredP = p * 1.35;

        // Compress high-coverage clouds into broader formations.
        vec2 overcastP = p * 0.68;

        // Natural domain distortion.
        vec2 warp = vec2(
          fbm(p * 0.72 + vec2(2.4, 1.7)),
          fbm(p * 0.72 + vec2(8.2, 3.6))
        );

        float broad = fbm(
          p + (warp - 0.5) * 1.7
        );

        float scatteredShape = fbm(
          scatteredP + (warp - 0.5) * 1.9
        );

        float overcastShape = fbm(
          overcastP + (warp - 0.5) * 0.9
        );

        float detail = fbm(
          p * 2.15 + warp * 1.25
        );

        // Scattered clouds retain more individual structure.
        float normalShape = mix(
          broad,
          scatteredShape,
          scattered * 0.65
        );

        normalShape = mix(
          normalShape,
          detail,
          0.18
        );

        // Overcast clouds become broader and more connected.
        return mix(
          normalShape,
          overcastShape,
          overcast * 0.85
        );
      }

    void main() {
      vec2 wind = vec2(
        uTime * uWindSpeed,
        uTime * uWindSpeed * 0.16
      );

      vec2 p = vUv * vec2(
        uScale * 4.5,
        uScale * 1.3
      );

      p += wind;
      p += vec2(uSeed, uSeed * 0.37);

      float shape = cloudShape(p);

// Distinguish scattered formations from continuous cloud cover.
float overcast = smoothstep(0.68, 0.92, uCoverage);

float threshold = mix(
  0.79,
  0.32,
  uCoverage
);

float edgeSoftness = mix(
  0.075,
  0.16,
  overcast
);

float density = smoothstep(
  threshold - 0.035,
  threshold + edgeSoftness,
  shape
);

// Preserve more irregular edges in scattered formations.
// Reduce erosion as clouds merge into an overcast layer.
float erosion = fbm(p * 4.2 + 13.7);

float erosionStrength = mix(
  0.42,
  0.12,
  overcast
);

density *= mix(
  1.0 - erosionStrength,
  1.0,
  smoothstep(0.20, 0.68, erosion)
);

// Fade away almost completely when coverage is very low.
density *= smoothstep(
  0.015,
  0.16,
  uCoverage
);
      density *= smoothstep(
        0.015,
        0.16,
        uCoverage
      );

      // Estimate the cloud surface gradient to create
      // subtle light and shadow variation.
      float left = cloudShape(p - vec2(0.018, 0.0));
      float right = cloudShape(p + vec2(0.018, 0.0));
      float down = cloudShape(p - vec2(0.0, 0.018));
      float up = cloudShape(p + vec2(0.0, 0.018));

      vec3 cloudNormal = normalize(vec3(
        (left - right) * 3.0,
        (down - up) * 3.0,
        0.85
      ));

      vec3 lightDirection = normalize(vec3(
        uSunDirection.x,
        uSunDirection.y,
        abs(uSunDirection.z) + 0.25
      ));

      float sunlight = max(
        dot(cloudNormal, lightDirection),
        0.0
      );

      // Slightly darker undersides and brighter lit areas.
      float underside = 1.0 - smoothstep(
        0.28,
        0.82,
        vUv.y
      );

      vec3 shadowColor = vec3(
        0.43,
        0.49,
        0.58
      );

      vec3 daylightColor = vec3(
        0.88,
        0.91,
        0.95
      );

      vec3 sunlitColor = mix(
        daylightColor,
        uSunColor,
        0.30
      );

      vec3 cloudColor = mix(
        shadowColor,
        sunlitColor,
        0.48 + sunlight * 0.48
      );

      cloudColor *= 1.0 - underside * 0.16;

// At night, clouds take on a subtle blue-grey appearance.
vec3 nightCloudColor = vec3(0.20, 0.25, 0.36);

cloudColor = mix(
  nightCloudColor,
  cloudColor,
  smoothstep(0.02, 0.5, uDaylight)
);

float alpha = density * uOpacity *
  mix(0.62, 1.0, uDaylight);

  // Darken cloud undersides during thunderstorms.
vec3 stormColor = cloudColor * vec3(0.43, 0.49, 0.59);

cloudColor = mix(
  cloudColor,
  stormColor,
  uStorm
);

// Brief illumination from lightning inside the clouds.
cloudColor += vec3(0.65, 0.78, 1.0)
  * uLightning
  * 1.8;

      gl_FragColor = vec4(cloudColor, alpha);

      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `;

  function createCloudLayer(settings) {
    const uniforms = {
      uTime: { value: 0 },
      uCoverage: { value: 0.55 },
      uScale: { value: settings.scale },
      uOpacity: { value: settings.opacity },
      uWindSpeed: { value: settings.windSpeed },
      uSeed: { value: settings.seed },
      uSunDirection: {
        value: sunPosition.clone().normalize(),
      },
      uSunColor: {
        value: new THREE.Color(0xffe5bb),
      },
      uDaylight: { value: 0.55 },
      uStorm: { value: 0 },
      uLightning: { value: 0 },
    };

    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: cloudVertexShader,
      fragmentShader: cloudFragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: true,
    });

    const geometry = new THREE.PlaneGeometry(
      settings.width,
      settings.height,
      1,
      1
    );

    const mesh = new THREE.Mesh(
      geometry,
      material
    );

    mesh.position.set(
      0,
      settings.altitude,
      settings.distance
    );

    mesh.renderOrder = settings.renderOrder;

    scene.add(mesh);

    cloudLayers.push({
      mesh,
      geometry,
      material,
      uniforms,
      coverageScale: settings.coverageScale,
    });
  }

  // HIGH CLOUDS — thinner, finer and more dispersed.
  createCloudLayer({
    altitude: 310,
    distance: -650,
    width: 1900,
    height: 430,
    scale: 7.0,
    opacity: 0.48,
    windSpeed: 0.008,
    seed: 3.7,
    coverageScale: 0.62,
    renderOrder: 1,
  });

  // MID-LEVEL CLOUDS — broader and more structured.
  createCloudLayer({
    altitude: 220,
    distance: -440,
    width: 1800,
    height: 410,
    scale: 4.4,
    opacity: 0.68,
    windSpeed: 0.014,
    seed: 8.3,
    coverageScale: 0.84,
    renderOrder: 2,
  });

  // LOW CLOUDS — larger, softer and denser.
  createCloudLayer({
    altitude: 145,
    distance: -280,
    width: 1650,
    height: 390,
    scale: 3.1,
    opacity: 0.82,
    windSpeed: 0.019,
    seed: 14.6,
    coverageScale: 1.0,
    renderOrder: 3,
  });

  // WEATHER-DRIVEN CLOUD COVERAGE

  let targetCloudCover = 55;

  function setCloudCover(percentage) {
    targetCloudCover = THREE.MathUtils.clamp(
      Number(percentage) || 0,
      0,
      100
    );
  }

  // Initial atmospheric conditions.
  setCloudCover(55);

    // SOLAR POSITION CALCULATION
  // NOAA-based approximation using geographic coordinates and UTC.

  function calculateSolarPosition(latitude, longitude, date) {
    const radians = Math.PI / 180;
    const degrees = 180 / Math.PI;

    const julianDay =
      date.getTime() / 86400000 + 2440587.5;

    const century = (julianDay - 2451545) / 36525;

    const meanLongitude =
      (280.46646 +
        century * (36000.76983 + century * 0.0003032)) %
      360;

    const meanAnomaly =
      357.52911 +
      century * (35999.05029 - 0.0001537 * century);

    const eccentricity =
      0.016708634 -
      century * (0.000042037 + 0.0000001267 * century);

    const anomalyRadians = meanAnomaly * radians;
    const longitudeRadians = meanLongitude * radians;

    const equationCenter =
      Math.sin(anomalyRadians) *
        (1.914602 -
          century * (0.004817 + 0.000014 * century)) +
      Math.sin(2 * anomalyRadians) *
        (0.019993 - 0.000101 * century) +
      Math.sin(3 * anomalyRadians) * 0.000289;

    const omega = (125.04 - 1934.136 * century) * radians;

    const apparentLongitude =
      meanLongitude +
      equationCenter -
      0.00569 -
      0.00478 * Math.sin(omega);

    const meanObliquity =
      23 +
      (26 +
        (21.448 -
          century *
            (46.815 +
              century * (0.00059 - century * 0.001813))) /
          60) /
        60;

    const obliquity =
      meanObliquity + 0.00256 * Math.cos(omega);

    const obliquityRadians = obliquity * radians;
    const apparentLongitudeRadians =
      apparentLongitude * radians;

    const declination = Math.asin(
      Math.sin(obliquityRadians) *
        Math.sin(apparentLongitudeRadians)
    );

    const y = Math.tan(obliquityRadians / 2) ** 2;

    const equationOfTime =
      4 *
      degrees *
      (y * Math.sin(2 * longitudeRadians) -
        2 * eccentricity * Math.sin(anomalyRadians) +
        4 *
          eccentricity *
          y * 
          Math.sin(anomalyRadians) *
          Math.cos(2 * longitudeRadians) -
        0.5 * y * y * Math.sin(4 * longitudeRadians) -
        1.25 *
          eccentricity *
          eccentricity *
          Math.sin(2 * anomalyRadians));

    const utcMinutes =
      date.getUTCHours() * 60 +
      date.getUTCMinutes() +
      date.getUTCSeconds() / 60;

    let solarTime =
      (utcMinutes + equationOfTime + 4 * longitude) % 1440;

    if (solarTime < 0) solarTime += 1440;

    let hourAngle = solarTime / 4 - 180;

    if (hourAngle < -180) hourAngle += 360;

    const hourAngleRadians = hourAngle * radians;
    const latitudeRadians = latitude * radians;

    const cosineZenith =
      Math.sin(latitudeRadians) * Math.sin(declination) +
      Math.cos(latitudeRadians) *
        Math.cos(declination) *
        Math.cos(hourAngleRadians);

    const elevation = Math.asin(
      THREE.MathUtils.clamp(cosineZenith, -1, 1)
    );

    const azimuth = Math.atan2(
      Math.sin(hourAngleRadians),
      Math.cos(hourAngleRadians) * Math.sin(latitudeRadians) -
        Math.tan(declination) * Math.cos(latitudeRadians)
    ) + Math.PI;

    return {
      elevation: elevation * degrees,
      azimuth: azimuth * degrees,
    };
  }

  // Update the target lighting for a selected location.

  function setSunPosition(latitude, longitude, date) {
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      !(date instanceof Date) ||
      !Number.isFinite(date.getTime())
    ) {
      console.warn("Invalid solar position input.");
      return;
    }

    const solar = calculateSolarPosition(
      latitude,
      longitude,
      date
    );

    const elevation = solar.elevation * THREE.MathUtils.DEG2RAD;
    const azimuth = solar.azimuth * THREE.MathUtils.DEG2RAD;

    targetSunPosition.set(
      Math.sin(azimuth) * Math.cos(elevation),
      Math.sin(elevation),
      -Math.cos(azimuth) * Math.cos(elevation)
    ).normalize();

    // Civil twilight fades gradually between sunset and night.
    const daylight = THREE.MathUtils.smoothstep(
      solar.elevation,
      -18,
      8
    );

    // Direct sunlight disappears earlier than ambient sky light.
    const directSunlight = THREE.MathUtils.smoothstep(
      solar.elevation,
      -5,
      12
    );

    targetDaylight = daylight;

    const warmSun = new THREE.Color(0xffa45c);
    const whiteSun = new THREE.Color(0xffffff);

    targetSunColor.copy(warmSun).lerp(
      whiteSun,
      THREE.MathUtils.smoothstep(
        solar.elevation,
        -2,
        35
      )
    );

    targetSunIntensity = directSunlight * 2.45;

    // Never let the natural landscape become completely black.
    targetAmbientIntensity = 0.85 + daylight * 1.15;

    // Subtle moonlight becomes more prominent after sunset.
    targetMoonIntensity = (1 - daylight) * 0.28;

    // Atmospheric haze changes from daylight grey to night blue.
    targetFogColor.copy(nightFogColor).lerp(
      dayFogColor,
      daylight
    );

    targetHemisphereSkyColor.copy(nightSkyColor).lerp(
      daySkyColor,
      daylight
    );

    targetHemisphereGroundColor.copy(nightGroundColor).lerp(
      dayGroundColor,
      daylight
    );

    console.info("FORECAST solar position updated.", {
      elevation: solar.elevation.toFixed(2),
      azimuth: solar.azimuth.toFixed(2),
      daylight: daylight.toFixed(2),
    });
  }

  // Default appearance until weather data is received.
  setCloudCover(55);

  // RESPONSIVE RENDERING
  function resizeRenderer() {
    const width = container.clientWidth;
    const height = container.clientHeight;

    if (!width || !height) return;

    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    renderer.setSize(width, height);
  }

  window.addEventListener("resize", resizeRenderer);

// ANIMATION
// ANIMATION
let animationFrame;

const weatherEffects = createWeatherEffects(scene, {
  setRain,
  setCloudCover,
});

const clock = new THREE.Clock();

function animate() {

  const delta = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  const sunBlend = 1 - Math.exp(-delta * 1.5);

  // Smoothly move the sun across the sky.
  sunPosition.lerp(targetSunPosition, sunBlend).normalize();

  // Update the atmospheric sky.
  uniforms["sunPosition"].value.copy(sunPosition);

  // Update directional sunlight.
  sunlight.position.copy(sunPosition).multiplyScalar(100);
  sunlight.color.lerp(targetSunColor, sunBlend);

  sunlight.intensity = THREE.MathUtils.damp(
    sunlight.intensity,
    targetSunIntensity,
    1.5,
    delta
  );

    // Smooth moonlight transition.
  moonlight.position
    .copy(sunPosition)
    .multiplyScalar(-100);

  moonlight.intensity = THREE.MathUtils.damp(
    moonlight.intensity,
    targetMoonIntensity,
    1.2,
    delta
  );

  // Blend the environment's ambient colours.
  ambientLight.color.lerp(targetHemisphereSkyColor, sunBlend);
  ambientLight.groundColor.lerp(targetHemisphereGroundColor, sunBlend);

  // Transition atmospheric fog.
  scene.fog.color.lerp(targetFogColor, sunBlend);

  // Update environmental illumination.
  ambientLight.intensity = THREE.MathUtils.damp(
    ambientLight.intensity,
    targetAmbientIntensity,
    1.5,
    delta
  );

  // Update all cloud layers.
  for (const layer of cloudLayers) {
    layer.uniforms.uTime.value = elapsed;

    const layerTarget =
      (targetCloudCover / 100) * layer.coverageScale;

    layer.uniforms.uCoverage.value =
      THREE.MathUtils.damp(
        layer.uniforms.uCoverage.value,
        layerTarget,
        0.75,
        delta
      );

    layer.uniforms.uDaylight.value = THREE.MathUtils.damp(
    layer.uniforms.uDaylight.value,
    targetDaylight,
    1.2,
    delta
  );

    layer.uniforms.uSunDirection.value.copy(
      sunPosition
    ).normalize();

    layer.uniforms.uSunColor.value.copy(
      sunlight.color
    );
  }

  // Update weather-driven precipitation.
 updateRain(delta);

const weatherState = weatherEffects.update(
  delta,
  elapsed
);

// Synchronize storm conditions across all cloud layers.
for (const layer of cloudLayers) {
  layer.uniforms.uStorm.value = weatherState.storm;
  layer.uniforms.uLightning.value = weatherState.lightning;
}
  renderer.render(scene, camera);
  animationFrame = requestAnimationFrame(animate);
}
  animate();

  return {
    scene,
    camera,
    renderer,
    sky,
    setCloudCover,
    setSunPosition,
    setRain,
    setWeather: weatherEffects.setWeather,

    destroy() {
      cancelAnimationFrame(animationFrame);

      window.removeEventListener("resize", resizeRenderer);

      for (const object of landscapeObjects) {
        object.geometry.dispose();
        object.material.dispose();
      }

      for (const layer of cloudLayers) {
        scene.remove(layer.mesh);
        layer.geometry.dispose();
        layer.material.dispose();
      }

      weatherEffects.destroy();
      scene.remove(rain);
      rainGeometry.dispose();
      rainMaterial.dispose();

      terrainTexture.dispose();
      sky.geometry.dispose();
      sky.material.dispose();

      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
