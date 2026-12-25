
import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
} from "three";

import { Sky } from "three/addons/objects/Sky.js";

export function initializeEnvironment() {
  const scene = new Scene();

  scene.background = new Color("#9bbbd5");
  scene.fog = new Fog("#a9bfd0", 3000, 18000);

  const camera = new PerspectiveCamera(
    70,
    window.innerWidth / window.innerHeight,
    0.1,
    1000000
  );

  camera.position.set(0, 1.7, 0);
  camera.lookAt(0, 1.7, -1);

  const renderer = new WebGLRenderer({
    antialias: true,
    alpha: false,
  });

  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio, 2)
  );

  renderer.setSize(
    window.innerWidth,
    window.innerHeight
  );

  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.8;

  const canvas = renderer.domElement;

  canvas.style.position = "fixed";
  canvas.style.inset = "0";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.zIndex = "5";
  canvas.style.pointerEvents = "none";
  canvas.style.opacity = "0";
  canvas.style.transition = "opacity 1.5s ease";

  document.body.appendChild(canvas);

  // Atmospheric sky
  const sky = new Sky();

  sky.scale.setScalar(450000);
  scene.add(sky);

  const skyUniforms = sky.material.uniforms;

  skyUniforms["turbidity"].value = 8;
  skyUniforms["rayleigh"].value = 2;
  skyUniforms["mieCoefficient"].value = 0.005;
  skyUniforms["mieDirectionalG"].value = 0.8;

  // Initial sun position
  const sunPosition = skyUniforms["sunPosition"].value;

  sunPosition.set(10000, 12000, -10000);

  // Natural ground and horizon
  const ground = new Mesh(
    new PlaneGeometry(20000, 20000),
    new MeshStandardMaterial({
      color: "#71846e",
      roughness: 1,
    })
  );

  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;

  scene.add(ground);

  // Atmospheric lighting
  const hemisphereLight = new HemisphereLight(
    "#d9eaff",
    "#64715c",
    1.4
  );

  scene.add(hemisphereLight);

  const sunlight = new DirectionalLight(
    "#fff1d5",
    2
  );

  sunlight.position.set(10000, 12000, -10000);
  scene.add(sunlight);

  // Keep the scene correctly sized
  function handleResize() {
    camera.aspect =
      window.innerWidth / window.innerHeight;

    camera.updateProjectionMatrix();

    renderer.setSize(
      window.innerWidth,
      window.innerHeight
    );

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, 2)
    );
  }

  window.addEventListener("resize", handleResize);

  let animationFrame;

  function animate() {
    animationFrame = requestAnimationFrame(animate);

    renderer.render(scene, camera);
  }

  animate();

  function show() {
    canvas.style.opacity = "1";
  }

  function hide() {
    canvas.style.opacity = "0";
  }

  function destroy() {
    cancelAnimationFrame(animationFrame);

    window.removeEventListener("resize", handleResize);

    scene.traverse((object) => {
      if (object.geometry) {
        object.geometry.dispose();
      }

      if (object.material) {
        if (Array.isArray(object.material)) {
          object.material.forEach((material) => material.dispose());
        } else {
          object.material.dispose();
        }
      }
    });

    renderer.dispose();
    canvas.remove();
  }

  return {
    scene,
    camera,
    renderer,
    show,
    hide,
    destroy,
  };
}
