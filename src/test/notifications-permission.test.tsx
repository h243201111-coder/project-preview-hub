import { render, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/quran/components/language-provider";
import Notifications from "@/quran/pages/notifications";
import { DEFAULT_SETTINGS } from "@/quran/lib/reminder-schedule";

const reminders = vi.hoisted(() => ({
  isNativeApp: vi.fn(),
  loadSettings: vi.fn(),
  requestPermission: vi.fn(),
  saveSettings: vi.fn(),
  applyReminders: vi.fn(),
}));

vi.mock("@/quran/lib/reminders", () => reminders);
vi.mock("@/quran/wouter-shim", () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
}));

describe("notification permission timing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    reminders.isNativeApp.mockReturnValue(true);
    reminders.loadSettings.mockReturnValue(DEFAULT_SETTINGS);
    reminders.requestPermission.mockResolvedValue(true);
  });

  it("requests notification permission when the reminders page is opened", async () => {
    render(<LanguageProvider><Notifications /></LanguageProvider>);

    await waitFor(() => expect(reminders.requestPermission).toHaveBeenCalledOnce());
    expect(reminders.applyReminders).not.toHaveBeenCalled();
  });

  it("does not request native permission in the browser preview", async () => {
    reminders.isNativeApp.mockReturnValue(false);
    render(<LanguageProvider><Notifications /></LanguageProvider>);

    await waitFor(() => expect(reminders.loadSettings).toHaveBeenCalledOnce());
    expect(reminders.requestPermission).not.toHaveBeenCalled();
  });
});
