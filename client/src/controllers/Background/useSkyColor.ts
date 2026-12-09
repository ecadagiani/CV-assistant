import { useEffect, useState } from 'react';

import { getSkyBackgroundColor } from 'src/styles/skyColor';

/** The color of the sky for the time of the day, updated every minute. */
function useSkyColor(): string {
  const [skyColor, setSkyColor] = useState(getSkyBackgroundColor);

  useEffect(function followTheTimeOfDay() {
    const interval = setInterval(() => {
      setSkyColor(getSkyBackgroundColor());
    }, 60000); // Every minute

    return function stopFollowingTheTimeOfDay() {
      clearInterval(interval);
    };
  }, []);

  return skyColor;
}

export default useSkyColor;
