"use client";

import React from "react";
import { useAuthStore } from "@/store/authStore";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { Moon, Sun, Bell, User, Building2 } from "lucide-react";

const BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api").replace(/\/api\/?$/, '');

export function Header() {
  const { user, company } = useAuthStore();
  const { theme, setTheme } = useTheme();

  const effectiveLogo = theme === 'dark' && company?.logoDark ? company.logoDark : company?.logo;

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-background/95 backdrop-blur px-6">
      <div className="flex items-center gap-3">
        {effectiveLogo ? (
          <img
            src={`${BASE_URL}/uploads/${effectiveLogo}`}
            alt={company?.name || "Logo"}
            className="h-9 w-9 object-contain rounded"
          />
        ) : (
          <Building2 className="h-7 w-7 text-muted-foreground" />
        )}
        <p className="text-sm text-muted-foreground">Bienvenue, {user?.firstName} {user?.lastName}</p>
      </div>

      <div className="flex items-center gap-3">
        {/* Theme toggle */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        >
          {theme === "dark" ? (
            <Sun className="h-5 w-5" />
          ) : (
            <Moon className="h-5 w-5" />
          )}
        </Button>

        {/* Notifications placeholder */}
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5" />
          <span className="absolute -right-0.5 -top-0.5 h-4 w-4 rounded-full bg-destructive text-[10px] font-bold text-white flex items-center justify-center">
            3
          </span>
        </Button>

        {/* User avatar */}
        <div className="flex items-center gap-2 rounded-lg border px-3 py-1.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <User className="h-4 w-4" />
          </div>
          <div className="hidden md:block">
            <p className="text-sm font-medium">{user?.firstName} {user?.lastName}</p>
            <p className="text-xs text-muted-foreground capitalize">{user?.role?.toLowerCase()}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
