"use client";

import Link from "next/link";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function Topbar() {
  const { setTheme, theme } = useTheme();

  return (
    <header className="sticky top-0 z-20 border-b bg-background/95 px-4 py-3 sm:px-6 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] items-center gap-3">
        <Link href="/" className="mr-1 text-sm font-semibold tracking-tight">
          FireLens
        </Link>

        <Badge variant="secondary" className="hidden h-9 rounded-md sm:inline-flex px-3 text-sm font-medium">
          Santa Rosa Wildfire
        </Badge>

        <nav className="flex sm:ml-2 items-center gap-1">
          <Button asChild variant="ghost" size="sm">
            <Link href="/">Home</Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href="/metrics">Metrics</Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href="/evaluate">Evaluate</Link>
          </Button>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Toggle theme"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          </Button>
        </div>
      </div>
    </header>
  );
}
