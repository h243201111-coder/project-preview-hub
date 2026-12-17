import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";

export type DeviceCoordinates = {
  latitude: number;
  longitude: number;
};

/**
 * Requests location only when a feature such as Qibla actually needs it.
 * Native Android uses the Capacitor runtime-permission flow; browsers keep
 * their normal geolocation prompt and behavior.
 */
export async function getDeviceCoordinates(options: PositionOptions = {}): Promise<DeviceCoordinates> {
  if (Capacitor.isNativePlatform()) {
    const permission = await Geolocation.requestPermissions({
      permissions: ["coarseLocation", "location"],
    });
    if (permission.coarseLocation !== "granted" && permission.location !== "granted") {
      throw new Error("location-permission-denied");
    }
    const position = await Geolocation.getCurrentPosition({
      enableHighAccuracy: options.enableHighAccuracy ?? true,
      timeout: options.timeout ?? 15000,
      maximumAge: options.maximumAge ?? 60000,
    });
    return { latitude: position.coords.latitude, longitude: position.coords.longitude };
  }

  if (!navigator.geolocation) throw new Error("location-unavailable");
  return new Promise<DeviceCoordinates>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
      reject,
      options,
    );
  });
}
