"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, ClipboardCheck, Stethoscope } from "lucide-react";
import { Button, Card } from "@/components/ui/primitives";

export default function RoleDashboardsHubPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">Doctor & Receptionist Dashboards</h1>
        <p className="text-xs text-[#64748B]">
          Role-focused clinical and front-desk command centers with full patient access
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Card className="p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
              <Stethoscope className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-[#0F172A]">Doctor Clinical Dashboard</h2>
            <p className="text-xs text-[#64748B]">
              Outpatient consultation queue with triage vitals, allergy alerts, searchable directory of all hospital patients, IPD ward rounds, lab orders, and 1-click EMR prescribing.
            </p>
          </div>
          <Link href="/doctor-dashboard">
            <Button className="w-full">
              Open Doctor Dashboard <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </Card>

        <Card className="p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]">
              <ClipboardCheck className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-[#0F172A]">Receptionist Front-Desk Dashboard</h2>
            <p className="text-xs text-[#64748B]">
              Fast patient registration, walk-in & scheduled appointment booking, 1-click OPD check-in, full patient search, live bed availability, and pending billing collections.
            </p>
          </div>
          <Link href="/reception-dashboard">
            <Button variant="secondary" className="w-full">
              Open Receptionist Desk <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </Card>
      </div>
    </div>
  );
}
