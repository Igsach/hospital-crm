"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BedDouble,
  CalendarClock,
  ClipboardCheck,
  FileHeart,
  FlaskConical,
  Pill,
  RefreshCw,
  Search,
  Stethoscope,
  Users,
} from "lucide-react";
import { Badge, Button, Card, CardHeader, Input, statusVariant } from "@/components/ui/primitives";
import { useShell } from "@/components/shell/AppShell";
import { formatDate, formatDateTime } from "@/lib/utils";

export default function DoctorDashboardPage() {
  const { user } = useShell();
  const [visits, setVisits] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [totalPatients, setTotalPatients] = useState(0);
  const [admissions, setAdmissions] = useState<any[]>([]);
  const [labOrders, setLabOrders] = useState<any[]>([]);
  const [patientSearch, setPatientSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const loadDoctorWorkspace = async () => {
    setLoading(true);
    try {
      const [opdRes, apptRes, patRes, bedRes, labRes] = await Promise.all([
        fetch("/api/v1/opd", { cache: "no-store" }),
        fetch("/api/v1/appointments", { cache: "no-store" }),
        fetch(`/api/v1/patients?pageSize=25&q=${encodeURIComponent(patientSearch.trim())}`, { cache: "no-store" }),
        fetch("/api/v1/beds", { cache: "no-store" }),
        fetch("/api/v1/laboratory", { cache: "no-store" }),
      ]);
      if (opdRes.ok) setVisits((await opdRes.json()).data.visits || []);
      if (apptRes.ok) setAppointments((await apptRes.json()).data.items || []);
      if (patRes.ok) {
        const pj = await patRes.json();
        setPatients(pj.data.items || []);
        setTotalPatients(pj.data.total || 0);
      }
      if (bedRes.ok) setAdmissions(((await bedRes.json()).data.admissions || []).filter((a: any) => a.status === "ADMITTED"));
      if (labRes.ok) setLabOrders((await labRes.json()).data.orders || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(loadDoctorWorkspace, 160);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientSearch]);

  const waitingVisits = visits.filter((v) => ["WAITING", "VITALS_DONE", "IN_CONSULTATION"].includes(v.queue_status));
  const completedVisits = visits.filter((v) => v.queue_status === "COMPLETED");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">Doctor Clinical Dashboard</h1>
            <Badge variant="primary">
              <Stethoscope className="h-3 w-3" /> {user?.fullName || "Consultant"}
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Live outpatient queue, triage vitals, full patient directory, ward rounds & instant EMR prescribing
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadDoctorWorkspace} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Link href="/emr">
            <Button size="sm">
              <Pill className="h-3.5 w-3.5" /> Open EMR & Rx Builder
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Waiting / Active Queue</span>
            <ClipboardCheck className="h-4 w-4 text-[#2563EB]" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-[#0F172A] tabular-nums">{waitingVisits.length}</p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">Patients ready for consult</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Consults Completed</span>
            <Activity className="h-4 w-4 text-[#16A34A]" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-[#0F172A] tabular-nums">{completedVisits.length}</p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">Signed clinical encounters</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Scheduled Appointments</span>
            <CalendarClock className="h-4 w-4 text-[#0EA5E9]" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-[#0F172A] tabular-nums">{appointments.length}</p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">Across OPD schedule</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Active IPD Ward Rounds</span>
            <BedDouble className="h-4 w-4 text-[#F59E0B]" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-[#0F172A] tabular-nums">{admissions.length}</p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">Admitted inpatients</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">All Hospital Patients</span>
            <Users className="h-4 w-4 text-[#0F172A]" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-[#0F172A] tabular-nums">{totalPatients}</p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">Searchable EMR records</p>
        </Card>
      </div>

      {/* Main Split: Live OPD Queue + All Patients */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8 space-y-5">
          {/* Live OPD Queue */}
          <Card className="overflow-hidden">
            <CardHeader
              title="Outpatient Consultation Queue & Triage Vitals"
              subtitle="Click Write Rx to launch EMR with patient context"
              action={
                <Link href="/opd" className="text-xs font-medium text-[#2563EB] hover:underline flex items-center gap-0.5">
                  Full OPD Board <ArrowUpRight className="h-3 w-3" />
                </Link>
              }
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                    <th className="px-4 py-3">Token</th>
                    <th className="px-4 py-3">Patient & Allergies</th>
                    <th className="px-4 py-3">Vitals</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Clinical Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-xs">
                  {visits.slice(0, 8).map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-bold text-[#2563EB]">#{v.token_number}</td>
                      <td className="px-4 py-3">
                        <Link href={`/patients/${v.patient_id}`} className="font-semibold text-[#0F172A] hover:text-[#2563EB]">
                          {v.patient_name}
                        </Link>
                        <p className="text-[11px] text-[#64748B]">{v.uhid} · {v.gender}/{v.age_years}y · {v.doctor_name}</p>
                        {v.allergies_summary && v.allergies_summary !== "None Known" && (
                          <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium text-[#DC2626]">
                            <AlertTriangle className="h-3 w-3" /> {v.allergies_summary}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-[#0F172A]">
                        {v.latest_vitals ? (
                          <div>
                            <span>BP {v.latest_vitals.bp_systolic}/{v.latest_vitals.bp_diastolic}</span> · <span>PR {v.latest_vitals.pulse}</span>
                            <p className="text-[#64748B]">SpO2 {v.latest_vitals.spo2}% · {v.latest_vitals.temperature_f}°F</p>
                          </div>
                        ) : (
                          <span className="text-[#64748B]">Awaiting vitals</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={statusVariant(v.queue_status)}>{v.queue_status}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <Link href={`/emr?patientId=${v.patient_id}&visitId=${v.id}`}>
                            <Button size="sm">
                              <FileHeart className="h-3.5 w-3.5" /> Consult / Rx
                            </Button>
                          </Link>
                          <Link href={`/patients/${v.patient_id}`}>
                            <Button size="sm" variant="outline">360°</Button>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {visits.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#64748B]">
                        No OPD visits queued right now.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {/* All Patients Searchable Directory */}
          <Card className="overflow-hidden">
            <CardHeader
              title="All Patients Directory"
              subtitle="Instant access to every patient's allergies, chronic conditions, and full medical history"
              action={
                <div className="relative w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                  <Input
                    value={patientSearch}
                    onChange={(e) => setPatientSearch(e.target.value)}
                    placeholder="Search Name, UHID, Mobile..."
                    className="h-8 pl-8 text-xs"
                  />
                </div>
              }
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                    <th className="px-4 py-2.5">UHID</th>
                    <th className="px-4 py-2.5">Patient</th>
                    <th className="px-4 py-2.5">Blood</th>
                    <th className="px-4 py-2.5">Chronic / Allergies</th>
                    <th className="px-4 py-2.5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-xs">
                  {patients.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#2563EB]">{p.uhid}</td>
                      <td className="px-4 py-2.5">
                        <Link href={`/patients/${p.id}`} className="font-semibold text-[#0F172A] hover:text-[#2563EB]">
                          {p.full_name}
                        </Link>
                        <p className="text-[11px] text-[#64748B]">{p.gender} · {p.age_years ?? "—"}y · {p.mobile}</p>
                      </td>
                      <td className="px-4 py-2.5"><Badge variant="danger">{p.blood_group || "N/A"}</Badge></td>
                      <td className="px-4 py-2.5 max-w-[240px]">
                        <p className="truncate text-[#0F172A]">{p.chronic_conditions || "No chronic conditions"}</p>
                        {p.allergies_summary && p.allergies_summary !== "None Known" && (
                          <p className="truncate text-[11px] text-[#DC2626]">Allergy: {p.allergies_summary}</p>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <Link href={`/patients/${p.id}`}>
                            <Button size="sm" variant="outline">360° Record</Button>
                          </Link>
                          <Link href={`/emr?patientId=${p.id}`}>
                            <Button size="sm" variant="ghost">Write Rx</Button>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* Right Clinical Column */}
        <div className="xl:col-span-4 space-y-5">
          <Card>
            <CardHeader
              title="IPD Ward Rounds"
              subtitle="Currently admitted inpatients"
              action={
                <Link href="/ipd" className="text-xs font-medium text-[#2563EB] hover:underline">
                  IPD Ward
                </Link>
              }
            />
            <div className="divide-y divide-[#E2E8F0] px-4 text-xs">
              {admissions.map((ad) => (
                <Link key={ad.id} href={`/patients/${ad.patient_id}`} className="block py-3 hover:bg-slate-50">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#0F172A]">{ad.patient_name}</span>
                    <Badge variant="primary">{ad.ward_name} · {ad.bed_number}</Badge>
                  </div>
                  <p className="mt-1 text-[#64748B]">{ad.admission_diagnosis}</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">Admitted {formatDate(ad.admitted_at)} · {ad.admission_no}</p>
                </Link>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Laboratory Results & Pending Orders"
              action={<FlaskConical className="h-4 w-4 text-[#0EA5E9]" />}
            />
            <div className="divide-y divide-[#E2E8F0] px-4 text-xs">
              {labOrders.slice(0, 6).map((lo) => (
                <Link key={lo.id} href="/laboratory" className="flex items-center justify-between py-2.5 hover:bg-slate-50">
                  <div>
                    <p className="font-semibold text-[#0F172A]">{lo.order_no} · {lo.patient_name}</p>
                    <p className="text-[11px] text-[#64748B]">{formatDateTime(lo.ordered_at)}</p>
                  </div>
                  <Badge variant={statusVariant(lo.status)}>{lo.status}</Badge>
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
