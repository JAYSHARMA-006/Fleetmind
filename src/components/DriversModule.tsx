import React, { useState } from 'react';
import { AlertTriangle, Plus, Trash2, UserCheck } from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import type { DriverAvailability } from '../types/fleet';

export const DriversModule: React.FC = () => {
  const { drivers, trucks, trips, addDriver, updateDriver, deleteDriver } = useFleet();
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    licenseNumber: '',
    licenseExpiry: '2028-06-30',
    assignedTruckId: '',
    availabilityStatus: 'Available' as DriverAvailability,
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 2) return;
    await addDriver({
      name: form.name.trim(),
      phone: form.phone.trim(),
      licenseNumber: form.licenseNumber.trim().toUpperCase(),
      licenseExpiry: form.licenseExpiry,
      assignedTruckId: form.assignedTruckId || undefined,
      availabilityStatus: form.availabilityStatus,
    });
    setShowAdd(false);
    setForm({
      name: '',
      phone: '',
      licenseNumber: '',
      licenseExpiry: '2028-06-30',
      assignedTruckId: '',
      availabilityStatus: 'Available',
    });
  };

  const isExpiringSoon = (dateStr: string) => {
    const diffDays = (new Date(dateStr).getTime() - Date.now()) / 86400000;
    return diffDays <= 60;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#0B1426] p-4">
        <div>
          <h3 className="text-base font-semibold text-white">Driver Roster & Compliance</h3>
          <p className="text-xs text-slate-400">Manage commercial licenses, vehicle assignments, and duty status</p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-600 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Driver
        </button>
      </div>

      {drivers.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-10 text-center">
          <p className="text-sm text-white">No drivers added yet</p>
          <p className="text-xs text-slate-400 mt-1">Add drivers to assign them to trucks and highway trips.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {drivers.map((drv) => {
            const assignedTruck = trucks.find((t) => t.id === drv.assignedTruckId);
            const drvTrips = trips.filter((tr) => tr.driverId === drv.id);
            const expiring = isExpiringSoon(drv.licenseExpiry);
            return (
              <div key={drv.id} className="rounded-xl border border-slate-800 bg-[#0B1426] p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-base font-semibold text-white flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-orange-400" />
                      {drv.name}
                    </h4>
                    <p className="text-xs font-mono text-slate-400 mt-0.5">{drv.phone}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteDriver(drv.id)}
                    aria-label={`Remove driver ${drv.name}`}
                    className="rounded-md border border-slate-800 p-1.5 text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="rounded-lg border border-slate-800/80 bg-[#070D1A] p-3 text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-400">License No</span>
                    <span className="font-mono text-white">{drv.licenseNumber}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">License Expiry</span>
                    <span className={`font-mono tabular-nums flex items-center gap-1 ${expiring ? 'text-amber-400' : 'text-slate-200'}`}>
                      {expiring && <AlertTriangle className="w-3.5 h-3.5" />}
                      {drv.licenseExpiry}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Completed / Logged Trips</span>
                    <span className="font-mono tabular-nums text-white">{drv.totalTrips + drvTrips.length}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Assigned Truck</label>
                    <select
                      aria-label={`Assign truck to ${drv.name}`}
                      value={drv.assignedTruckId || ''}
                      onChange={(e) => void updateDriver(drv.id, { assignedTruckId: e.target.value })}
                      className="w-full rounded-md border border-slate-700 bg-[#070D1A] px-2 py-1.5 text-xs text-white"
                    >
                      <option value="">Unassigned</option>
                      {trucks.map((t) => (
                        <option key={t.id} value={t.id}>{t.registrationNumber}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Availability</label>
                    <select
                      aria-label={`Availability for ${drv.name}`}
                      value={drv.availabilityStatus}
                      onChange={(e) =>
                        void updateDriver(drv.id, {
                          availabilityStatus: e.target.value as DriverAvailability,
                        })
                      }
                      className="w-full rounded-md border border-slate-700 bg-[#070D1A] px-2 py-1.5 text-xs text-white"
                    >
                      <option value="Available">Available</option>
                      <option value="On Duty">On Duty</option>
                      <option value="Off Duty">Off Duty</option>
                    </select>
                  </div>
                </div>
                {assignedTruck && (
                  <p className="text-[11px] text-slate-400">
                    Active cab: {assignedTruck.registrationNumber} ({assignedTruck.currentLocation})
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleAdd} className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0B1324] p-6 space-y-4">
            <h3 className="text-lg font-bold text-white">Add Driver Profile</h3>
            <div>
              <label htmlFor="drv-name" className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
              <input
                id="drv-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Ramesh Yadav"
                className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="drv-phone" className="block text-xs font-medium text-slate-300 mb-1">Phone</label>
                <input
                  id="drv-phone"
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="+91 98XXX XXXXX"
                  className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label htmlFor="drv-exp" className="block text-xs font-medium text-slate-300 mb-1">License Expiry</label>
                <input
                  id="drv-exp"
                  type="date"
                  required
                  value={form.licenseExpiry}
                  onChange={(e) => setForm((p) => ({ ...p, licenseExpiry: e.target.value }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white"
                />
              </div>
            </div>
            <div>
              <label htmlFor="drv-lic" className="block text-xs font-medium text-slate-300 mb-1">License Number</label>
              <input
                id="drv-lic"
                type="text"
                required
                value={form.licenseNumber}
                onChange={(e) => setForm((p) => ({ ...p, licenseNumber: e.target.value }))}
                placeholder="RJ14-20190012345"
                className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white uppercase"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-orange-500 px-5 py-2 text-xs font-semibold text-white hover:bg-orange-600"
              >
                Save Driver
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
