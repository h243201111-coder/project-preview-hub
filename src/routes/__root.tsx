import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Layout } from "../quran/components/layout";
import { Toaster } from "../quran/components/ui/toaster";
import { TooltipProvider } from "../quran/components/ui/tooltip";
import { StartupScreen } from "../quran/components/startup-screen";
import { LanguageProvider } from "../quran/components/language-provider";
import { KnowledgeProvider } from "../quran/components/knowledge-provider";
import { DailyQuestion } from "../quran/components/daily-question";
import { AppPreparation } from "../quran/components/app-preparation";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "color-scheme", content: "only light" },
      { name: "viewport", content: "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" },
      { title: "تقوى القلوب | محمد صديق المنشاوي | تطبيق متكامل" },
      {
        name: "description",
        content:
          "تطبيق تقوى القلوب: قراءة المصحف، الاستماع للتلاوات، التفسير، الحديث، الأذكار والأدعية، مواقيت الصلاة والقبلة.",
      },
      { property: "og:title", content: "تقوى القلوب | محمد صديق المنشاوي | تطبيق متكامل" },
      {
        property: "og:description",
        content:
          "قراءة المصحف، الاستماع للتلاوات، التفسير، الحديث، الأذكار والأدعية، مواقيت الصلاة والقبلة.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <HeadContent />
      </head>
      <body>
        <StartupScreen />
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  useEffect(() => {
    import("../quran/lib/reminders").then((m) => m.refreshRemindersOnStart());
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
      <AppPreparation />
      <KnowledgeProvider>
      <TooltipProvider>
        <Layout>
          {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
          <Outlet />
        </Layout>
        <DailyQuestion />
        <Toaster />
      </TooltipProvider>
      </KnowledgeProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}
