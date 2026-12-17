import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDeviceCoordinates } from "@/quran/lib/device-location";

const native = vi.hoisted(() => ({
  isNativePlatform: vi.fn(),
  requestPermissions: vi.fn(),
  getCurrentPosition: vi.fn(),
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: native.isNativePlatform },
}));
vi.mock("@capacitor/geolocation", () => ({
  Geolocation: {
    requestPermissions: native.requestPermissions,
    getCurrentPosition: native.getCurrentPosition,
  },
}));

describe("device location permission", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    native.isNativePlatform.mockReturnValue(true);
  });

  it("requests native location permission before reading Qibla coordinates", async () => {
    native.requestPermissions.mockResolvedValue({ location: "granted", coarseLocation: "granted" });
    native.getCurrentPosition.mockResolvedValue({ coords: { latitude: 24.7136, longitude: 46.6753 } });

    await expect(getDeviceCoordinates()).resolves.toEqual({ latitude: 24.7136, longitude: 46.6753 });
    expect(native.requestPermissions).toHaveBeenCalledWith({ permissions: ["coarseLocation", "location"] });
    expect(native.getCurrentPosition).toHaveBeenCalledOnce();
    expect(native.requestPermissions.mock.invocationCallOrder[0]).toBeLessThan(native.getCurrentPosition.mock.invocationCallOrder[0]);
  });

  it("does not read the location when permission is denied", async () => {
    native.requestPermissions.mockResolvedValue({ location: "denied", coarseLocation: "denied" });

    await expect(getDeviceCoordinates()).rejects.toThrow("location-permission-denied");
    expect(native.getCurrentPosition).not.toHaveBeenCalled();
  });
});
