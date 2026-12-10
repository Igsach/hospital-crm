"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Hospital, Lock, Mail, ShieldCheck } from "lucide-react";
import { Button, Card, Input } from "@/components/ui/primitives";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || "Sign in failed");
        return;
      }
      const roleCode = json.data?.user?.roleCode;
      if (roleCode === "DOCTOR") {
        router.push("/doctor-dashboard");
      } else if (roleCode === "RECEPTIONIST") {
        router.push("/reception-dashboard");
      } else {
        router.push("/dashboard");
      }
      router.refresh();
    } catch {
      setError("Network error while signing in");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-[420px] space-y-6">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#2563EB] text-white shadow-sm">
            <Hospital className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold tracking-tight text-[#0F172A]">
            HospitalOS Enterprise
          </h1>
          <p className="mt-1 text-xs text-[#64748B]">
            HMS · EMR/EHR · Healthcare CRM · Hospital ERP
          </p>
        </div>

        {/* Clean Sign-In Card */}
        <Card className="p-6 sm:p-7 shadow-[0_4px_20px_rgba(15,23,42,0.05)]">
          <div className="mb-5">
            <h2 className="text-base font-semibold text-[#0F172A]">Sign in to your workspace</h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Enter your staff credentials to access clinical and operational modules.
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#DC2626]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">Staff Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <Input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 pl-9"
                  placeholder="Enter staff email"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <Input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 pl-9"
                  placeholder="Enter password"
                />
              </div>
            </div>

            <Button type="submit" disabled={loading} className="w-full h-10">
              {loading ? "Authenticating..." : "Sign In"}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </Button>
          </form>
        </Card>

        <div className="flex items-center justify-center gap-2 text-[11px] text-[#64748B]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
          <span>Protected by server-side RBAC, encrypted sessions & audit logging</span>
        </div>
      </div>
    </div>
  );
}
