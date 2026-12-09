import React, { useMemo, useState } from 'react';
import {
  Download,
  FileText,
  Fuel,
  Inbox,
  Receipt,
  ScrollText,
  Search,
} from 'lucide-react';
import { useFleet } from '../../context/FleetContext';
import { sanitizeCsvCell } from '../../utils/adminAnalytics';
import { triggerCsvDownload } from '../../utils/csvDownload';

interface AdminExpensesFuelAuditSectionProps {
  mode: 'expenses_fuel' | 'audit_inquiries';
}

function buildGenericCsv(headers: string[], rows: unknown[][]): string {
  return [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((r) => r.map(sanitizeCsvCell).join(',')),
  ].join('\n');
}

export const AdminExpensesFuelAuditSection: React.FC<AdminExpensesFuelAuditSectionProps> = ({
  mode,
}) => {
  const {
    expenses,
    fuelRecords,
    documents,
    trucks,
    allUsers,
    auditLogs,
    contactInquiries,
    adminRecordExport,
  } = useFleet();

  const [ledgerTab, setLedgerTab] = useState<'expenses' | 'fuel' | 'documents'>('expenses');
  const [auditTab, setAuditTab] = useState<'audit' | 'inquiries'>('audit');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const userMap = useMemo(() => {
    const m = new Map<string, string>();
    allUsers.forEach((u) => {
      m.set(u.uid, `${u.displayName}${u.companyName ? ` (${u.companyName})` : ''}`);
    });
    return m;
  }, [allUsers]);

  const truckMap = useMemo(() => {
    const m = new Map<string, string>();
    trucks.forEach((t) => m.set(t.id, t.registrationNumber));
    return m;
  }, [trucks]);

  if (mode === 'expenses_fuel') {
    const totalExpensesInr = expenses.reduce((sum, e) => sum + Number(e.amountInr || 0), 0);
    const totalFuelCostInr = fuelRecords.reduce((sum, f) => sum + Number(f.costInr || 0), 0);
    const totalLiters = fuelRecords.reduce((sum, f) => sum + Number(f.liters || 0), 0);
    const totalDistance = fuelRecords.reduce((sum, f) => sum + Number(f.distanceKm || 0), 0);
    const avgMileage = totalLiters > 0 ? (totalDistance / totalLiters).toFixed(2) : '0.00';

    const q = search.trim().toLowerCase();

    const filteredExpenses = expenses.filter((e) => {
      if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
      if (!q) return true;
      const ownerLabel = (userMap.get(e.ownerId) || e.ownerId).toLowerCase();
      const reg = (e.truckRegistration || truckMap.get(e.truckId) || '').toLowerCase();
      return (
        ownerLabel.includes(q) ||
        reg.includes(q) ||
        e.category.toLowerCase().includes(q) ||
        (e.notes || '').toLowerCase().includes(q)
      );
    });

    const filteredFuel = fuelRecords.filter((f) => {
      if (!q) return true;
      const ownerLabel = (userMap.get(f.ownerId) || f.ownerId).toLowerCase();
      const reg = (f.truckRegistration || truckMap.get(f.truckId) || '').toLowerCase();
      return (
        ownerLabel.includes(q) ||
        reg.includes(q) ||
        (f.station || '').toLowerCase().includes(q)
      );
    });

    const filteredDocs = documents.filter((d) => {
      if (!q) return true;
      const ownerLabel = (userMap.get(d.ownerId) || d.ownerId).toLowerCase();
      const reg = (truckMap.get(d.truckId) || '').toLowerCase();
      return (
        ownerLabel.includes(q) ||
        reg.includes(q) ||
        d.docType.toLowerCase().includes(q) ||
        d.fileName.toLowerCase().includes(q)
      );
    });

    const handleExportLedger = async () => {
      const stamp = new Date().toISOString().slice(0, 10);
      if (ledgerTab === 'expenses') {
        const csv = buildGenericCsv(
          ['Date', 'Operator', 'Truck Registration', 'Category', 'Amount (INR)', 'Notes'],
          filteredExpenses.map((e) => [
            e.date,
            userMap.get(e.ownerId) || e.ownerId,
            e.truckRegistration || truckMap.get(e.truckId) || e.truckId,
            e.category,
            e.amountInr,
            e.notes || '',
          ])
        );
        triggerCsvDownload(`fleetmind-platform-expenses-${stamp}.csv`, csv);
        await adminRecordExport('platform_expenses', filteredExpenses.length);
      } else if (ledgerTab === 'fuel') {
        const csv = buildGenericCsv(
          ['Date', 'Operator', 'Truck Registration', 'Station', 'Liters', 'Cost (INR)', 'Distance (km)', 'Odometer (km)'],
          filteredFuel.map((f) => [
            f.date,
            userMap.get(f.ownerId) || f.ownerId,
            f.truckRegistration || truckMap.get(f.truckId) || f.truckId,
            f.station || '',
            f.liters,
            f.costInr,
            f.distanceKm,
            f.odometerKm,
          ])
        );
        triggerCsvDownload(`fleetmind-platform-fuel-${stamp}.csv`, csv);
        await adminRecordExport('platform_fuel_records', filteredFuel.length);
      } else {
        const csv = buildGenericCsv(
          ['Document Type', 'Truck Registration', 'Operator', 'File Name', 'Expiry Date'],
          filteredDocs.map((d) => [
            d.docType,
            truckMap.get(d.truckId) || d.truckId,
            userMap.get(d.ownerId) || d.ownerId,
            d.fileName,
            d.expiryDate,
          ])
        );
        triggerCsvDownload(`fleetmind-vehicle-documents-${stamp}.csv`, csv);
        await adminRecordExport('vehicle_documents', filteredDocs.length);
      }
    };

    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white">Platform Expenses, Fuel &amp; Document Vault</h2>
            <p className="text-xs text-slate-400">
              Complete CEO visibility into every fleet expense entry, diesel &amp; fuel fill-up, and uploaded vehicle compliance document across all accounts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleExportLedger()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-orange-500/40 bg-orange-500/10 hover:bg-orange-500/20 px-3 py-1.5 text-[11px] font-semibold text-orange-300 self-start lg:self-auto"
          >
            <Download className="w-3.5 h-3.5" />
            Export Current View (CSV)
          </button>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-4">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Total Logged Fleet Expenses</span>
              <Receipt className="w-4 h-4 text-orange-400" />
            </div>
            <p className="mt-2 text-xl font-bold font-mono text-white">
              ₹{totalExpensesInr.toLocaleString('en-IN')}
            </p>
            <p className="mt-1 text-[11px] font-mono text-slate-400">{expenses.length} expense records</p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-4">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Total Fuel Spend</span>
              <Fuel className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="mt-2 text-xl font-bold font-mono text-emerald-400">
              ₹{totalFuelCostInr.toLocaleString('en-IN')}
            </p>
            <p className="mt-1 text-[11px] font-mono text-slate-400">
              {totalLiters.toLocaleString('en-IN')} L across {fuelRecords.length} fills
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-4">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Platform Fleet Mileage</span>
              <Fuel className="w-4 h-4 text-sky-400" />
            </div>
            <p className="mt-2 text-xl font-bold font-mono text-sky-400">{avgMileage} km/L</p>
            <p className="mt-1 text-[11px] font-mono text-slate-400">
              {totalDistance.toLocaleString('en-IN')} km tracked
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-4">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Vehicle Compliance Documents</span>
              <FileText className="w-4 h-4 text-amber-400" />
            </div>
            <p className="mt-2 text-xl font-bold font-mono text-white">{documents.length}</p>
            <p className="mt-1 text-[11px] font-mono text-slate-400">RC, Insurance, Fitness, PUC</p>
          </div>
        </div>

        {/* Filter & Tabs */}
        <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'expenses', label: `Expenses Ledger (${expenses.length})` },
              { id: 'fuel', label: `Fuel Records (${fuelRecords.length})` },
              { id: 'documents', label: `Compliance Docs (${documents.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setLedgerTab(t.id as typeof ledgerTab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  ledgerTab === t.id
                    ? 'bg-orange-500 text-white'
                    : 'border border-slate-800 bg-[#050914] text-slate-300 hover:border-slate-600'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {ledgerTab === 'expenses' && (
              <select
                aria-label="Filter expenses by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#050914] px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="all">All Categories</option>
                <option value="Diesel">Diesel</option>
                <option value="Toll">Toll</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Driver Salary">Driver Salary</option>
                <option value="Insurance">Insurance</option>
                <option value="Repairs">Repairs</option>
                <option value="Other">Other</option>
              </select>
            )}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search truck, operator, notes..."
                className="rounded-lg border border-slate-700 bg-[#050914] pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 w-60"
              />
            </div>
          </div>
        </div>

        {/* Table Content */}
        <div className="rounded-2xl border border-slate-800 bg-[#0A1120] overflow-x-auto">
          {ledgerTab === 'expenses' && (
            <table className="w-full text-left border-collapse min-w-[820px] text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Fleet Operator</th>
                  <th className="py-3 px-4">Truck</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Notes</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      No expense records match the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredExpenses.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-900/40">
                      <td className="py-3 px-4 font-mono text-slate-300">{e.date}</td>
                      <td className="py-3 px-4 text-white">{userMap.get(e.ownerId) || e.ownerId}</td>
                      <td className="py-3 px-4 font-mono text-orange-400">
                        {e.truckRegistration || truckMap.get(e.truckId) || e.truckId}
                      </td>
                      <td className="py-3 px-4">
                        <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-200">
                          {e.category}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-400">{e.notes || '—'}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-white">
                        ₹{e.amountInr.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {ledgerTab === 'fuel' && (
            <table className="w-full text-left border-collapse min-w-[840px] text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Fleet Operator</th>
                  <th className="py-3 px-4">Truck</th>
                  <th className="py-3 px-4">Station</th>
                  <th className="py-3 px-4">Volume</th>
                  <th className="py-3 px-4">Distance / Mileage</th>
                  <th className="py-3 px-4 text-right">Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredFuel.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      No fuel fill records match the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredFuel.map((f) => {
                    const kmpl = f.liters > 0 ? (f.distanceKm / f.liters).toFixed(2) : '0.00';
                    return (
                      <tr key={f.id} className="hover:bg-slate-900/40">
                        <td className="py-3 px-4 font-mono text-slate-300">{f.date}</td>
                        <td className="py-3 px-4 text-white">{userMap.get(f.ownerId) || f.ownerId}</td>
                        <td className="py-3 px-4 font-mono text-orange-400">
                          {f.truckRegistration || truckMap.get(f.truckId) || f.truckId}
                        </td>
                        <td className="py-3 px-4 text-slate-300">{f.station || 'Highway Pump'}</td>
                        <td className="py-3 px-4 font-mono text-slate-200">{f.liters} L</td>
                        <td className="py-3 px-4 font-mono text-slate-300">
                          {f.distanceKm} km · <span className="text-emerald-400">{kmpl} km/L</span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-white">
                          ₹{f.costInr.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {ledgerTab === 'documents' && (
            <table className="w-full text-left border-collapse min-w-[760px] text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">Document Type</th>
                  <th className="py-3 px-4">Truck Registration</th>
                  <th className="py-3 px-4">Owner / Operator</th>
                  <th className="py-3 px-4">File Reference</th>
                  <th className="py-3 px-4 text-right">Expiry Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredDocs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      No vehicle compliance documents uploaded yet.
                    </td>
                  </tr>
                ) : (
                  filteredDocs.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-900/40">
                      <td className="py-3 px-4 font-semibold text-white">{d.docType}</td>
                      <td className="py-3 px-4 font-mono text-orange-400">
                        {truckMap.get(d.truckId) || d.truckId}
                      </td>
                      <td className="py-3 px-4 text-slate-200">{userMap.get(d.ownerId) || d.ownerId}</td>
                      <td className="py-3 px-4 text-slate-400">{d.fileName}</td>
                      <td className="py-3 px-4 text-right font-mono text-amber-300">{d.expiryDate}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  }

  // mode === 'audit_inquiries'
  const q = search.trim().toLowerCase();
  const filteredAudit = auditLogs.filter((log) => {
    if (!q) return true;
    return (
      log.action.toLowerCase().includes(q) ||
      log.targetType.toLowerCase().includes(q) ||
      log.details.toLowerCase().includes(q) ||
      (userMap.get(log.actorUid) || log.actorUid).toLowerCase().includes(q)
    );
  });

  const filteredInquiries = contactInquiries.filter((inq) => {
    if (!q) return true;
    return (
      inq.name.toLowerCase().includes(q) ||
      inq.email.toLowerCase().includes(q) ||
      (inq.role || '').toLowerCase().includes(q) ||
      inq.message.toLowerCase().includes(q)
    );
  });

  const handleExportAuditOrInquiries = async () => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (auditTab === 'audit') {
      const csv = buildGenericCsv(
        ['Timestamp', 'Actor', 'Action', 'Target Type', 'Target ID', 'Details'],
        filteredAudit.map((l) => [
          l.createdAt || '',
          userMap.get(l.actorUid) || l.actorUid,
          l.action,
          l.targetType,
          l.targetId,
          l.details,
        ])
      );
      triggerCsvDownload(`fleetmind-audit-trail-${stamp}.csv`, csv);
      await adminRecordExport('audit_trail', filteredAudit.length);
    } else {
      const csv = buildGenericCsv(
        ['Date', 'Name', 'Email', 'Phone', 'Role', 'Message'],
        filteredInquiries.map((inq) => [
          inq.createdAt ? inq.createdAt.slice(0, 10) : '',
          inq.name,
          inq.email,
          inq.phone || '',
          inq.role || '',
          inq.message,
        ])
      );
      triggerCsvDownload(`fleetmind-contact-inquiries-${stamp}.csv`, csv);
      await adminRecordExport('contact_inquiries', filteredInquiries.length);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">Audit Trail &amp; Enterprise Contact Inquiries</h2>
          <p className="text-xs text-slate-400">
            Inspect every immutable administrative governance log and every inbound business inquiry submitted on FleetMind.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleExportAuditOrInquiries()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-orange-500/40 bg-orange-500/10 hover:bg-orange-500/20 px-3 py-1.5 text-[11px] font-semibold text-orange-300 self-start lg:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setAuditTab('audit')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              auditTab === 'audit'
                ? 'bg-orange-500 text-white'
                : 'border border-slate-800 bg-[#050914] text-slate-300'
            }`}
          >
            <ScrollText className="w-3.5 h-3.5" />
            Security &amp; Admin Audit Logs ({auditLogs.length})
          </button>
          <button
            type="button"
            onClick={() => setAuditTab('inquiries')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              auditTab === 'inquiries'
                ? 'bg-orange-500 text-white'
                : 'border border-slate-800 bg-[#050914] text-slate-300'
            }`}
          >
            <Inbox className="w-3.5 h-3.5" />
            Contact Inquiries ({contactInquiries.length})
          </button>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search logs or inquiries..."
            className="rounded-lg border border-slate-700 bg-[#050914] pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 w-60"
          />
        </div>
      </div>

      {auditTab === 'audit' ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0A1120] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[840px] text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Target</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredAudit.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    No administrative audit logs recorded yet.
                  </td>
                </tr>
              ) : (
                filteredAudit.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-900/40">
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                      {log.createdAt ? log.createdAt.replace('T', ' ').slice(0, 19) : '—'}
                    </td>
                    <td className="py-3 px-4">
                      <span className="rounded-md bg-orange-500/15 border border-orange-500/30 px-2 py-0.5 text-[10px] font-mono font-semibold text-orange-300">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-300">
                      {log.targetType} · {log.targetId.slice(0, 16)}
                    </td>
                    <td className="py-3 px-4 text-white">{userMap.get(log.actorUid) || log.actorUid}</td>
                    <td className="py-3 px-4 text-slate-300">{log.details}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredInquiries.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-10 text-center text-xs text-slate-400">
              No public contact inquiries submitted yet.
            </div>
          ) : (
            filteredInquiries.map((inq) => (
              <div
                key={inq.id}
                className="rounded-2xl border border-slate-800 bg-[#0A1120] p-4 space-y-2 text-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-white">
                      {inq.name} <span className="text-slate-400 font-normal">({inq.email})</span>
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Role: {inq.role || 'Not specified'} · Phone: {inq.phone || 'Not provided'}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500">
                    {inq.createdAt ? inq.createdAt.slice(0, 16).replace('T', ' ') : ''}
                  </span>
                </div>
                <p className="text-slate-200 bg-[#050914] border border-slate-800 rounded-xl p-3">
                  {inq.message}
                </p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
