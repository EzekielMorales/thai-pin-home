"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  getCurrentUser,
  isDemoMode,
  resetDemoData,
  subscribeAuthChanges,
  switchDemoRole,
} from "@/lib/data-service";
import { UserProfile } from "@/types";
import { RotateCcw, ShieldCheck, User, UserCheck } from "lucide-react";

export default function DemoRoleToolbar() {
  const [mounted, setMounted] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [expanded, setExpanded] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    setMounted(true);
    if (!isDemoMode()) return;
    getCurrentUser().then(setUser);
    return subscribeAuthChanges(setUser);
  }, []);

  if (!mounted || !isDemoMode()) return null;

  const activeRole: "guest" | "owner" | "admin" = !user
    ? "guest"
    : user.role === "admin"
    ? "admin"
    : "owner";

  async function handleSwitch(role: "guest" | "owner" | "admin") {
    await switchDemoRole(role);
    if (role === "admin" && pathname !== "/admin") {
      router.push("/admin");
    } else if (role === "guest" && pathname !== "/") {
      router.push("/");
    } else {
      router.refresh();
      window.dispatchEvent(new Event("tph-data-updated"));
    }
  }

  async function handleReset() {
    if (!confirm("รีเซ็ตข้อมูลตัวอย่างทั้งหมดกลับเป็นค่าเริ่มต้นหรือไม่?")) return;
    await resetDemoData();
    window.dispatchEvent(new Event("tph-data-updated"));
    router.push("/");
  }

  return (
    <div className="fixed bottom-4 right-14 z-[1200] max-w-[calc(100vw-4.5rem)]">
      <div className="rounded-2xl border border-slate-200/90 bg-white/95 p-2.5 shadow-xl backdrop-blur-md">
        <div className="flex items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500 animate-pulse" />
            <span className="text-xs font-semibold text-slate-700">
              โหมดทดสอบ (Local Demo)
            </span>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="text-[11px] font-medium text-slate-500 hover:text-slate-800"
          >
            {expanded ? "ย่อ" : "สลับบทบาท"}
          </button>
        </div>

        {expanded && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleSwitch("guest")}
              className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
                activeRole === "guest"
                  ? "bg-slate-900 text-white shadow-sm"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <User className="h-3.5 w-3.5" />
              User / Guest
            </button>

            <button
              type="button"
              onClick={() => handleSwitch("owner")}
              className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
                activeRole === "owner"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <UserCheck className="h-3.5 w-3.5" />
              Owner (เจ้าของหอ)
            </button>

            <button
              type="button"
              onClick={() => handleSwitch("admin")}
              className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
                activeRole === "admin"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin (ตรวจสลิป)
            </button>

            <button
              type="button"
              onClick={handleReset}
              title="รีเซ็ตข้อมูลตัวอย่าง"
              className="rounded-xl bg-slate-100 p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
