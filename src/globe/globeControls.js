
import { Cartesian3 } from "cesium";

export function flyToLocation(viewer, location) {
  const destination = Cartesian3.fromDegrees(
    location.longitude,
    location.latitude,
    1200000
  );

  return new Promise((resolve) => {
    viewer.camera.flyTo({
      destination,
      duration: 2.8,

      complete: () => {
        resolve(true);
      },

      cancel: () => {
        resolve(false);
      },
    });
  });
}
