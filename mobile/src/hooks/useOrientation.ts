import { useState, useEffect } from 'react';
import * as ScreenOrientation from 'expo-screen-orientation';

export const useOrientation = () => {
  const [orientation, setOrientation] = useState<ScreenOrientation.Orientation>(
    ScreenOrientation.Orientation.UNKNOWN
  );

  useEffect(() => {
    // Initial fetch
    ScreenOrientation.getOrientationAsync().then(setOrientation);

    // Subscription
    const subscription = ScreenOrientation.addOrientationChangeListener((evt) => {
      setOrientation(evt.orientationInfo.orientation);
    });

    return () => {
      ScreenOrientation.removeOrientationChangeListener(subscription);
    };
  }, []);

  const isPortrait = 
    orientation === ScreenOrientation.Orientation.PORTRAIT_UP || 
    orientation === ScreenOrientation.Orientation.PORTRAIT_DOWN;

  return { orientation, isPortrait };
};
