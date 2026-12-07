import React, { useMemo, useState } from 'react';
import { FileText, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import type { Truck, TruckAvailability, TruckFuelType } from '../types/fleet';

const TRUCK_TYPES = [
  '32ft MXL Container',
  '20ft Closed Container',
  'Open Body 24T',
  'Reefer 15T',
  '14-Wheeler Trailer',
  'LCV 7.5T',
];

export const FleetModule: React.FC = () => {
  const { trucks, drivers, documents, addTruck, updateTruck, deleteTruck, addVehicleDocument } = useFleet();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'reg' | 'capacity' | 'status'>('reg');

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [docModalTruck, setDocModalTruck] = useState<Truck | null>(null);

  const [form, setForm] = useState({
    registrationNumber: '',
    truckType: '32ft MXL Container',
    capacityTons: '18',
    fuelType: 'Diesel' as TruckFuelType,
    driverId: '',
    currentLocation: 'Jaipur',
    availabilityStatus: 'Available' as TruckAvailability,
    insuranceExpiry: '2027-06-30',
    fitnessExpiry: '2027-09-30',
  });
  const [formError, setFormError] = useState('');

  const [docForm, setDocForm] = useState({
    docType: 'Insurance' as 'Insurance' | 'Fitness' | 'National Permit' | 'PUC' | 'RC' | 'Driver License',
    fileName: '',
    expiryDate: '2027-12-31',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trucks
      .filter((t) => {
        if (statusFilter !== 'all' && t.availabilityStatus !== statusFilter) return false;
        if (!q) return true;
        return (
          t.registrationNumber.toLowerCase().includes(q) ||
          t.truckType.toLowerCase().includes(q) ||
          t.currentLocation.toLowerCase().includes(q) ||
          (t.driverName || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'capacity') return b.capacityTons - a.capacityTons;
        if (sortBy === 'status') return a.availabilityStatus.localeCompare(b.availabilityStatus);
        return a.registrationNumber.localeCompare(b.registrationNumber);
      });
  }, [trucks, search, statusFilter, sortBy]);

  const openAdd = () => {
    setEditingId(null);
    setForm({
      registrationNumber: '',
      truckType: '32ft MXL Container',
      capacityTons: '18',
      fuelType: 'Diesel',
      driverId: drivers[0]?.id || '',
      currentLocation: 'Jaipur',
      availabilityStatus: 'Available',
      insuranceExpiry: '2027-06-30',
      fitnessExpiry: '2027-09-30',
    });
    setFormError('');
    setShowModal(true);
  };

  const openEdit = (t: Truck) => {
    setEditingId(t.id);
    setForm({
      registrationNumber: t.registrationNumber,
      truckType: t.truckType,
      capacityTons: String(t.capacityTons),
      fuelType: t.fuelType,
      driverId: t.driverId || '',
      currentLocation: t.currentLocation,
      availabilityStatus: t.availabilityStatus,
      insuranceExpiry: t.insuranceExpiry,
      fitnessExpiry: t.fitnessExpiry,
    });
    setFormError('');
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const reg = form.registrationNumber.trim().toUpperCase();
    const cap = Number(form.capacityTons);
    if (reg.length < 4) {
      setFormError('Enter a valid registration number (e.g. RJ14GA9021).');
      return;
    }
    if (!Number.isFinite(cap) || cap <= 0 || cap > 200) {
      setFormError('Capacity must be between 1 and 200 tons.');
      return;
    }
    const driverObj = drivers.find((d) => d.id === form.driverId);

    const payload = {
      registrationNumber: reg,
      truckType: form.truckType,
      capacityTons: cap,
      fuelType: form.fuelType,
      driverId: form.driverId || undefined,
      driverName: driverObj?.name || undefined,
      currentLocation: form.currentLocation.trim() || 'Jaipur',
      availabilityStatus: form.availabilityStatus,
      insuranceExpiry: form.insuranceExpiry,
      fitnessExpiry: form.fitnessExpiry,
    };

    if (editingId) {
      await updateTruck(editingId, payload);
    } else {
      await addTruck(payload);
    }
    setShowModal(false);
  };

  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docModalTruck) return;
    const fileName = docForm.fileName.trim() || `${docModalTruck.registrationNumber}_${docForm.docType}.pdf`;
    await addVehicleDocument({
      truckId: docModalTruck.id,
      docType: docForm.docType,
      fileName,
      expiryDate: docForm.expiryDate,
    });
    setDocForm({ docType: 'Insurance', fileName: '', expiryDate: '2027-12-31' });
    setDocModalTruck(null);
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#0B1426] p-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[210px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Search trucks"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search reg no, type, hub, driver..."
              className="w-full rounded-lg border border-slate-700 bg-[#070D1A] pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by availability status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-xs text-slate-200 focus:border-orange-500 focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="Available">Available</option>
            <option value="On Trip">On Trip</option>
            <option value="Maintenance">Maintenance</option>
            <option value="Inactive">Inactive</option>
          </select>

          <select
            aria-label="Sort trucks"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'reg' | 'capacity' | 'status')}
            className="rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-xs text-slate-200 focus:border-orange-500 focus:outline-none"
          >
            <option value="reg">Sort: Registration</option>
            <option value="capacity">Sort: Capacity (High-Low)</option>
            <option value="status">Sort: Status</option>
          </select>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-600 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Truck
        </button>
      </div>

      {/* Fleet Table */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-12 text-center">
          <p className="text-sm font-medium text-white">
            {trucks.length === 0 ? 'No trucks registered yet' : 'No trucks match your filters'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {trucks.length === 0
              ? 'Add your first commercial vehicle to track compliance, drivers, and dispatch trips.'
              : 'Add a commercial truck or clear search filters to view your fleet.'}
          </p>
          <button
            type="button"
            onClick={openAdd}
            className="mt-4 rounded-lg bg-orange-500 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-600"
          >
            Add First Truck
          </button>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-800 bg-[#0B1426] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#080F1E] text-slate-400">
                  <th className="px-4 py-3 font-medium">Registration</th>
                  <th className="px-4 py-3 font-medium">Type & Capacity</th>
                  <th className="px-4 py-3 font-medium">Fuel</th>
                  <th className="px-4 py-3 font-medium">Driver</th>
                  <th className="px-4 py-3 font-medium">Current Hub</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Insurance / Fitness</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filtered.map((truck) => {
                  const truckDocs = documents.filter((d) => d.truckId === truck.id);
                  return (
                    <tr key={truck.id} className="hover:bg-slate-900/40">
                      <td className="px-4 py-3">
                        <p className="font-mono font-semibold text-white">{truck.registrationNumber}</p>
                        <p className="text-[11px] text-slate-400">
                          {truck.verified ? 'Verified RC' : 'Pending Verification'} · {truckDocs.length || truck.documentsCount || 0} docs
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-slate-200">{truck.truckType}</p>
                        <p className="text-[11px] font-mono tabular-nums text-slate-400">{truck.capacityTons} Tons</p>
                      </td>
                      <td className="px-4 py-3 text-slate-300">{truck.fuelType}</td>
                      <td className="px-4 py-3 text-slate-300">{truck.driverName || 'Unassigned'}</td>
                      <td className="px-4 py-3 text-slate-300">{truck.currentLocation}</td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Change status for ${truck.registrationNumber}`}
                          value={truck.availabilityStatus}
                          onChange={(e) =>
                            void updateTruck(truck.id, {
                              availabilityStatus: e.target.value as TruckAvailability,
                            })
                          }
                          className="rounded-md border border-slate-700 bg-[#070D1A] px-2 py-1 text-xs text-white focus:border-orange-500 focus:outline-none"
                        >
                          <option value="Available">Available</option>
                          <option value="On Trip">On Trip</option>
                          <option value="Maintenance">Maintenance</option>
                          <option value="Inactive">Inactive</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-[11px] text-slate-300">
                        <div>Ins: {truck.insuranceExpiry}</div>
                        <div className="text-slate-400">Fit: {truck.fitnessExpiry}</div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDocModalTruck(truck)}
                            aria-label={`Upload documents for ${truck.registrationNumber}`}
                            title="Upload vehicle document"
                            className="rounded-md border border-slate-700 p-1.5 text-slate-300 hover:border-orange-500/50 hover:text-white"
                          >
                            <Upload className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(truck)}
                            aria-label={`Edit ${truck.registrationNumber}`}
                            className="rounded-md border border-slate-700 p-1.5 text-slate-300 hover:border-orange-500/50 hover:text-white"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteTruck(truck.id)}
                            aria-label={`Delete ${truck.registrationNumber}`}
                            className="rounded-md border border-slate-700 p-1.5 text-rose-400 hover:border-rose-500/60 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Compliance Document Vault Summary */}
      {documents.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-5">
          <h3 className="text-sm font-semibold text-white mb-3">Vehicle Compliance Vault</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {documents.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#070D1A] px-3.5 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 text-orange-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-medium text-white truncate">{d.fileName}</p>
                    <p className="text-[11px] text-slate-400">{d.docType}</p>
                  </div>
                </div>
                <span className="font-mono tabular-nums text-[11px] text-slate-300 shrink-0 ml-2">
                  Exp {d.expiryDate}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add / Edit Truck Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0B1324] p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <h3 className="text-lg font-bold text-white">{editingId ? 'Edit Truck' : 'Add New Truck'}</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="trk-reg" className="block text-xs font-medium text-slate-300 mb-1">
                  Registration Number
                </label>
                <input
                  id="trk-reg"
                  type="text"
                  required
                  value={form.registrationNumber}
                  onChange={(e) => setForm((p) => ({ ...p, registrationNumber: e.target.value }))}
                  placeholder="RJ14GA9021"
                  className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white uppercase focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="trk-type" className="block text-xs font-medium text-slate-300 mb-1">
                  Truck Type
                </label>
                <select
                  id="trk-type"
                  value={form.truckType}
                  onChange={(e) => setForm((p) => ({ ...p, truckType: e.target.value }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                >
                  {TRUCK_TYPES.map((tt) => (
                    <option key={tt} value={tt}>{tt}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="trk-cap" className="block text-xs font-medium text-slate-300 mb-1">
                  Capacity (Tons)
                </label>
                <input
                  id="trk-cap"
                  type="number"
                  min="1"
                  max="200"
                  required
                  value={form.capacityTons}
                  onChange={(e) => setForm((p) => ({ ...p, capacityTons: e.target.value }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="trk-fuel" className="block text-xs font-medium text-slate-300 mb-1">
                  Fuel Type
                </label>
                <select
                  id="trk-fuel"
                  value={form.fuelType}
                  onChange={(e) => setForm((p) => ({ ...p, fuelType: e.target.value as TruckFuelType }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                >
                  <option value="Diesel">Diesel</option>
                  <option value="CNG">CNG</option>
                  <option value="LNG">LNG</option>
                  <option value="Electric">Electric</option>
                </select>
              </div>
              <div>
                <label htmlFor="trk-status" className="block text-xs font-medium text-slate-300 mb-1">
                  Status
                </label>
                <select
                  id="trk-status"
                  value={form.availabilityStatus}
                  onChange={(e) => setForm((p) => ({ ...p, availabilityStatus: e.target.value as TruckAvailability }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                >
                  <option value="Available">Available</option>
                  <option value="On Trip">On Trip</option>
                  <option value="Maintenance">Maintenance</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="trk-loc" className="block text-xs font-medium text-slate-300 mb-1">
                  Current Location
                </label>
                <input
                  id="trk-loc"
                  type="text"
                  required
                  value={form.currentLocation}
                  onChange={(e) => setForm((p) => ({ ...p, currentLocation: e.target.value }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="trk-drv" className="block text-xs font-medium text-slate-300 mb-1">
                  Assigned Driver
                </label>
                <select
                  id="trk-drv"
                  value={form.driverId}
                  onChange={(e) => setForm((p) => ({ ...p, driverId: e.target.value }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                >
                  <option value="">Unassigned</option>
                  {drivers.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="trk-ins" className="block text-xs font-medium text-slate-300 mb-1">
                  Insurance Expiry
                </label>
                <input
                  id="trk-ins"
                  type="date"
                  required
                  value={form.insuranceExpiry}
                  onChange={(e) => setForm((p) => ({ ...p, insuranceExpiry: e.target.value }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="trk-fit" className="block text-xs font-medium text-slate-300 mb-1">
                  Fitness Certificate Expiry
                </label>
                <input
                  id="trk-fit"
                  type="date"
                  required
                  value={form.fitnessExpiry}
                  onChange={(e) => setForm((p) => ({ ...p, fitnessExpiry: e.target.value }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                />
              </div>
            </div>

            {formError && <p className="text-xs text-rose-400">{formError}</p>}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-orange-500 px-5 py-2 text-xs font-semibold text-white hover:bg-orange-600"
              >
                {editingId ? 'Save Changes' : 'Save Truck'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Upload Vehicle Document Modal */}
      {docModalTruck && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleUploadDoc} className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0B1324] p-6 space-y-4">
            <h3 className="text-base font-bold text-white">
              Add Document for {docModalTruck.registrationNumber}
            </h3>
            <div>
              <label htmlFor="doc-type" className="block text-xs font-medium text-slate-300 mb-1">
                Document Type
              </label>
              <select
                id="doc-type"
                value={docForm.docType}
                onChange={(e) => setDocForm((p) => ({ ...p, docType: e.target.value as typeof docForm.docType }))}
                className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white"
              >
                <option value="Insurance">Insurance</option>
                <option value="Fitness">Fitness Certificate</option>
                <option value="National Permit">National Permit</option>
                <option value="PUC">PUC</option>
                <option value="RC">RC Book</option>
              </select>
            </div>
            <div>
              <label htmlFor="doc-file" className="block text-xs font-medium text-slate-300 mb-1">
                Select File or Reference Name
              </label>
              <input
                id="doc-file"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setDocForm((p) => ({ ...p, fileName: file.name }));
                }}
                className="w-full text-xs text-slate-300 file:mr-3 file:rounded-md file:border-0 file:bg-orange-500/20 file:px-3 file:py-1.5 file:text-orange-300"
              />
            </div>
            <div>
              <label htmlFor="doc-exp" className="block text-xs font-medium text-slate-300 mb-1">
                Expiry Date
              </label>
              <input
                id="doc-exp"
                type="date"
                required
                value={docForm.expiryDate}
                onChange={(e) => setDocForm((p) => ({ ...p, expiryDate: e.target.value }))}
                className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDocModalTruck(null)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-orange-500 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-600"
              >
                Save Document
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
