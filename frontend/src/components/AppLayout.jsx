import { Suspense } from "react";
import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";
import { Spinner } from "./States";

export default function AppLayout() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:bg-card focus:px-4 focus:py-2 focus:rounded-md">
        Skip to content
      </a>
      <Navbar />
      <main id="main" className="pt-24 px-4 md:px-8 lg:px-12 pb-12 max-w-7xl mx-auto w-full">
        <Suspense fallback={<Spinner />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
