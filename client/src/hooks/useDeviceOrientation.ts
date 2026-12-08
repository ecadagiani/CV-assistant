import { useEffect, useState } from 'react';

import { isMobileUserAgent } from 'src/utils/device';

/** iOS 13+ asks the visitor before it gives the orientation of the device. */
type DeviceOrientationEventIOS = {
  requestPermission?: () => Promise<PermissionState>;
};

function useDeviceOrientation() {
  const [deviceOrientation, setDeviceOrientation] = useState({ alpha: 0, beta: 0, gamma: 0 });
  const isPhone = isMobileUserAgent();

  useEffect(() => {
    const handleOrientation = (event: DeviceOrientationEvent) => {
      setDeviceOrientation({
        alpha: event.alpha ?? 0, // Z axis (0 to 360)
        beta: event.beta ?? 0, // X axis (-180 to 180)
        gamma: event.gamma ?? 0, // Y axis (-90 to 90)
      });
    };

    if (isPhone) {
      const OrientationEvent =
        typeof DeviceOrientationEvent !== 'undefined'
          ? // Safari on iOS adds requestPermission to the class
            (DeviceOrientationEvent as DeviceOrientationEventIOS)
          : undefined;
      if (typeof OrientationEvent?.requestPermission === 'function') {
        // iOS 13+ requires user permission
        OrientationEvent.requestPermission()
          .then((permissionState) => {
            if (permissionState === 'granted') {
              window.addEventListener('deviceorientation', handleOrientation);
            }
          })
          .catch((error: unknown) => {
            console.error(error);
          });
      } else {
        // Non iOS 13+ devices
        window.addEventListener('deviceorientation', handleOrientation);
      }
    }

    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, [isPhone]);

  return { deviceOrientation, isPhone };
}

export default useDeviceOrientation;
