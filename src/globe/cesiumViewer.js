import {
  Viewer,
  Cartesian3,
  Color,
  ImageryLayer,
  createWorldImageryAsync,
  IonWorldImageryStyle,
  Terrain,
} from "cesium";

export async function initializeGlobe(containerId) {
  const satelliteProvider = await createWorldImageryAsync({
    style: IonWorldImageryStyle.AERIAL,
  });

  const viewer = new Viewer(containerId, {
    baseLayer: new ImageryLayer(satelliteProvider),
    terrain: Terrain.fromWorldTerrain(),

    animation: false,
    timeline: false,
    baseLayerPicker: false,
    geocoder: false,
    homeButton: false,
    sceneModePicker: false,
    navigationHelpButton: false,
    fullscreenButton: false,
    infoBox: false,
    selectionIndicator: false,

    scene3DOnly: true,
    shouldAnimate: true,
  });

  viewer.scene.backgroundColor = Color.fromCssColorString("#080d14");
  viewer.scene.globe.enableLighting = true;
  viewer.scene.globe.showGroundAtmosphere = true;
  viewer.scene.skyAtmosphere.show = true;

  viewer.scene.screenSpaceCameraController.minimumZoomDistance = 100;
  viewer.scene.screenSpaceCameraController.maximumZoomDistance = 40000000;

  viewer.camera.setView({
    destination: Cartesian3.fromDegrees(15, 8, 22000000),
  });

  return viewer;
}
