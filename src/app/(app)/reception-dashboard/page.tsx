"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BedDouble,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Plus,
  RefreshCw,
  Search,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { Badge, Button, Card, CardHeader, Input, Modal, Select, statusVariant } from "@/components/ui/primitives";
import { formatDate, formatINR } from "@/lib/utils";

export default function ReceptionDashboardPage() {
  const [patients, setPatients] = useState<any[]>([]);
  const [totalPatients, setTotalPatients] = useState(0);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [beds, setBeds] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [patientSearch, setPatientSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [regOpen, setRegOpen] = useState(false);
  const [bookOpen, setBookOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [regForm, setRegForm] = useState({
    fullName: "",
    mobile: "",
    gender: "Male",
    ageYears: "",
    bloodGroup: "O+",
    city: "Bengaluru",
    patientCategory: "GENERAL",
  });

  const [bookForm, setBookForm] = useState({
    patientId: "",
    doctorId: "",
    appointmentDate: new Date().toISOString().slice(0, 10),
    slotTime: "10:30",
    appointmentType: "IN_PERSON",
    reason: "",
  });

  const loadDesk = async () => {
    setLoading(true);
    try {
      const [patRes, apptRes, docRes, bedRes, billRes] = await Promise.all([
        fetch(`/api/v1/patients?pageSize=30&q=${encodeURIComponent(patientSearch.trim())}`, { cache: "no-store" }),
        fetch("/api/v1/appointments", { cache: "no-store" }),
        fetch("/api/v1/doctors", { cache: "no-store" }),
        fetch("/api/v1/beds", { cache: "no-store" }),
        fetch("/api/v1/billing", { cache: "no-store" }),
      ]);

      if (patRes.ok) {
        const pj = await patRes.json();
        setPatients(pj.data.items || []);
        setTotalPatients(pj.data.total || 0);
        if (!bookForm.patientId && pj.data.items?.[0]) {
          setBookForm((f) => ({ ...f, patientId: pj.data.items[0].id }));
        }
      }
      if (apptRes.ok) setAppointments((await apptRes.json()).data.items || []);
      if (docRes.ok) {
        const dj = await docRes.json();
        setDoctors(dj.data.doctors || []);
        if (!bookForm.doctorId && dj.data.doctors?.[0]) {
          setBookForm((f) => ({ ...f, doctorId: dj.data.doctors[0].id }));
        }
      }
      if (bedRes.ok) setBeds((await bedRes.json()).data.beds || []);
      if (billRes.ok) setInvoices((await billRes.json()).data.invoices || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(loadDesk, 160);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientSearch]);

  const handleQuickRegister = async () => {
    setErrorMsg(null);
    const res = await fetch("/api/v1/patients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...regForm,
        ageYears: regForm.ageYears ? Number(regForm.ageYears) : null,
      }),
    });
    const j = await res.json();
    if (!res.ok || !j.ok) {
      setErrorMsg(j.data?.duplicateDetected ? "Duplicate patient detected with same mobile/name." : j.error || "Registration failed");
      return;
    }
    setRegOpen(false);
    setRegForm({ fullName: "", mobile: "", gender: "Male", ageYears: "", bloodGroup: "O+", city: "Bengaluru", patientCategory: "GENERAL" });
    loadDesk();
  };

  const handleQuickBook = async () => {
    setErrorMsg(null);
    const res = await fetch("/api/v1/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(bookForm),
    });
    const j = await res.json();
    if (!res.ok || !j.ok) {
      setErrorMsg(j.error || "Booking failed");
      return;
    }
    setBookOpen(false);
    loadDesk();
  };

  const handleCheckIn = async (id: string) => {
    const res = await fetch(`/api/v1/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "CHECKED_IN" }),
    });
    if (res.ok) loadDesk();
  };

  const availableBeds = beds.filter((b) => b.status === "AVAILABLE").length;
  const pendingInvoices = invoices.filter((i) => Number(i.balance_due) > 0);
  const activeQueue = appointments.filter((a) => ["BOOKED", "CONFIRMED", "CHECKED_IN", "WAITING", "IN_CONSULTATION"].includes(a.status));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">Receptionist Front-Desk Dashboard</h1>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Quick patient registration, walk-in tokens, appointment check-in, full patient search & billing desk
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadDesk} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={() => setRegOpen(true)}>
            <UserPlus className="h-3.5 w-3.5" /> Register Patient
          </Button>
          <Button size="sm" onClick={() => setBookOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> Book / Walk-in Appt
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Total Registered Patients</span>
            <Users className="h-4 w-4 text-[#2563EB]" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-[#0F172A] tabular-nums">{totalPatients}</p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">All UHID profiles accessible below</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Active Appointments & Queue</span>
            <CalendarClock className="h-4 w-4 text-[#0EA5E9]" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-[#0F172A] tabular-nums">{activeQueue.length}</p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">Awaiting check-in or consultation</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Available Beds</span>
            <BedDouble className="h-4 w-4 text-[#16A34A]" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-[#0F172A] tabular-nums">{availableBeds} / {beds.length}</p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">Ready for IPD admission</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Pending Collection Invoices</span>
            <CreditCard className="h-4 w-4 text-[#DC2626]" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-[#0F172A] tabular-nums">{pendingInvoices.length}</p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">
            {formatINR(pendingInvoices.reduce((s, i) => s + Number(i.balance_due), 0))} outstanding
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* All Patients Search & Quick Booking */}
        <Card className="xl:col-span-7 overflow-hidden">
          <CardHeader
            title="All Patients Directory"
            subtitle="Search by Name, UHID, or Mobile to check in or book instantly"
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
                  <th className="px-4 py-2.5">Patient Details</th>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5">Registered</th>
                  <th className="px-4 py-2.5">Quick Desk Actions</th>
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
                    <td className="px-4 py-2.5"><Badge variant="neutral">{p.patient_category}</Badge></td>
                    <td className="px-4 py-2.5 text-[#64748B]">{formatDate(p.registered_at)}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setBookForm((f) => ({ ...f, patientId: p.id }));
                            setBookOpen(true);
                          }}
                        >
                          <CalendarClock className="h-3.5 w-3.5 text-[#2563EB]" /> Book
                        </Button>
                        <Link href={`/patients/${p.id}`}>
                          <Button size="sm" variant="ghost">Profile</Button>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Right: Appointment Check-in Desk + Pending Invoices */}
        <div className="xl:col-span-5 space-y-5">
          <Card>
            <CardHeader
              title="Appointment Check-In & Token Queue"
              subtitle="One-click check-in sends patient to OPD vitals"
              action={
                <Link href="/appointments" className="text-xs font-medium text-[#2563EB] hover:underline">
                  Full Schedule
                </Link>
              }
            />
            <div className="divide-y divide-[#E2E8F0] px-4 text-xs max-h-80 overflow-y-auto">
              {appointments.slice(0, 10).map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-semibold text-[#0F172A]">
                      <span className="font-mono text-[#2563EB] mr-1.5">#{a.token_number}</span>
                      {a.patient_name}
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      {a.doctor_name} · {a.slot_time} · {formatINR(a.consultation_fee)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(a.status === "BOOKED" || a.status === "CONFIRMED") ? (
                      <Button size="sm" variant="outline" onClick={() => handleCheckIn(a.id)}>
                        <UserCheck className="h-3.5 w-3.5 text-[#16A34A]" /> Check In
                      </Button>
                    ) : (
                      <Badge variant={statusVariant(a.status)}>
                        {a.status === "COMPLETED" && <CheckCircle2 className="h-3 w-3" />} {a.status}
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Billing Desk · Pending Dues"
              action={
                <Link href="/billing" className="text-xs font-medium text-[#2563EB] hover:underline">
                  Open Billing
                </Link>
              }
            />
            <div className="divide-y divide-[#E2E8F0] px-4 text-xs">
              {pendingInvoices.slice(0, 5).map((inv) => (
                <Link key={inv.id} href="/billing" className="flex items-center justify-between py-2.5 hover:bg-slate-50">
                  <div>
                    <p className="font-semibold text-[#0F172A]">{inv.patient_name}</p>
                    <p className="font-mono text-[11px] text-[#64748B]">{inv.invoice_no} · {inv.category}</p>
                  </div>
                  <span className="font-mono font-semibold text-[#DC2626]">{formatINR(inv.balance_due)}</span>
                </Link>
              ))}
              {pendingInvoices.length === 0 && (
                <p className="py-5 text-center text-[#64748B]">All invoices settled.</p>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Quick Patient Registration Modal */}
      <Modal
        open={regOpen}
        onClose={() => {
          setRegOpen(false);
          setErrorMsg(null);
        }}
        title="Quick Patient Registration"
        subtitle="Generates unique UHID with duplicate mobile check"
      >
        <div className="space-y-3 text-xs">
          {errorMsg && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[#DC2626]">{errorMsg}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="mb-1 block font-medium">Full Name *</label>
              <Input value={regForm.fullName} onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })} placeholder="e.g. Rohan Deshpande" />
            </div>
            <div>
              <label className="mb-1 block font-medium">Mobile *</label>
              <Input value={regForm.mobile} onChange={(e) => setRegForm({ ...regForm, mobile: e.target.value })} placeholder="9845012345" />
            </div>
            <div>
              <label className="mb-1 block font-medium">Gender</label>
              <Select value={regForm.gender} onChange={(e) => setRegForm({ ...regForm, gender: e.target.value })}>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Age (Years)</label>
              <Input type="number" value={regForm.ageYears} onChange={(e) => setRegForm({ ...regForm, ageYears: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block font-medium">Blood Group</label>
              <Select value={regForm.bloodGroup} onChange={(e) => setRegForm({ ...regForm, bloodGroup: e.target.value })}>
                {["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"].map((bg) => (
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setRegOpen(false)}>Cancel</Button>
            <Button onClick={handleQuickRegister}>Register Patient</Button>
          </div>
        </div>
      </Modal>

      {/* Quick Book / Walk-in Modal */}
      <Modal
        open={bookOpen}
        onClose={() => {
          setBookOpen(false);
          setErrorMsg(null);
        }}
        title="Book Appointment / Walk-In Token"
      >
        <div className="space-y-3 text-xs">
          {errorMsg && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[#DC2626]">{errorMsg}</div>}
          <div>
            <label className="mb-1 block font-medium">Patient *</label>
            <Select value={bookForm.patientId} onChange={(e) => setBookForm({ ...bookForm, patientId: e.target.value })}>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.full_name} ({p.uhid})</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Doctor *</label>
            <Select value={bookForm.doctorId} onChange={(e) => setBookForm({ ...bookForm, doctorId: e.target.value })}>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>{d.full_name} — {d.department_name} ({formatINR(d.consultation_fee)})</option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block font-medium">Date</label>
              <Input type="date" value={bookForm.appointmentDate} onChange={(e) => setBookForm({ ...bookForm, appointmentDate: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block font-medium">Slot Time</label>
              <Input value={bookForm.slotTime} onChange={(e) => setBookForm({ ...bookForm, slotTime: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block font-medium">Type</label>
              <Select value={bookForm.appointmentType} onChange={(e) => setBookForm({ ...bookForm, appointmentType: e.target.value })}>
                <option value="IN_PERSON">In-Person</option>
                <option value="WALK_IN">Walk-In (Instant OPD)</option>
                <option value="FOLLOW_UP">Follow-Up</option>
              </Select>
            </div>
          </div>
          <div>
            <label className="mb-1 block font-medium">Visit Reason</label>
            <Input value={bookForm.reason} onChange={(e) => setBookForm({ ...bookForm, reason: e.target.value })} placeholder="Consultation reason" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setBookOpen(false)}>Cancel</Button>
            <Button onClick={handleQuickBook}>
              <ClipboardCheck className="h-3.5 w-3.5" /> Confirm Booking
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
