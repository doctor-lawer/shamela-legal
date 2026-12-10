import React, { useState, useMemo } from 'react';
import { Users, Plus, Search, Trash2, Edit3, Phone, FileBadge } from 'lucide-react';
import { JudicialCase, LegalClient } from '../../types/agenda';

interface ClientsTabProps {
  clients: LegalClient[];
  cases: JudicialCase[];
  onSaveClient: (client: LegalClient) => void;
  onDeleteClient: (clientId: string) => void;
}

export const ClientsTab: React.FC<ClientsTabProps> = ({
  clients,
  cases,
  onSaveClient,
  onDeleteClient,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<LegalClient | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [poaNumber, setPoaNumber] = useState('');
  const [poaOffice, setPoaOffice] = useState('');
  const [poaType, setPoaType] = useState<'عام قضايا' | 'خاص' | 'رسمي شامل'>('عام قضايا');
  const [notes, setNotes] = useState('');

  const openNewForm = () => {
    setEditingClient(null);
    setName('');
    setPhone('');
    setAddress('');
    setPoaNumber('');
    setPoaOffice('');
    setPoaType('عام قضايا');
    setNotes('');
    setIsFormOpen(true);
  };

  const openEditForm = (client: LegalClient) => {
    setEditingClient(client);
    setName(client.name);
    setPhone(client.phone);
    setAddress(client.address || '');
    setPoaNumber(client.poaNumber || '');
    setPoaOffice(client.poaOffice || '');
    setPoaType(client.poaType || 'عام قضايا');
    setNotes(client.notes || '');
    setIsFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const saved: LegalClient = {
      id: editingClient ? editingClient.id : `client-${Date.now()}`,
      name: name.trim(),
      phone: phone.trim(),
      address: address.trim() || undefined,
      poaNumber: poaNumber.trim() || undefined,
      poaOffice: poaOffice.trim() || undefined,
      poaType,
      notes: notes.trim() || undefined,
      createdAt: editingClient ? editingClient.createdAt : Date.now(),
    };
    onSaveClient(saved);
    setIsFormOpen(false);
  };

  const filteredClients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      c =>
        c.name.toLowerCase().includes(q) ||
        (c.phone && c.phone.includes(q)) ||
        (c.poaNumber && c.poaNumber.toLowerCase().includes(q))
    );
  }, [clients, searchQuery]);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#13141c] border border-[#2a2c3a] rounded-xl p-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            aria-label="بحث في دليل الموكلين والتوكيلات"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="بحث باسم الموكل، الهاتف، أو رقم التوكيل..."
            className="w-full bg-[#191a24] border border-[#313344] rounded-lg pr-9 pl-3 py-1.5 text-xs text-gray-100 focus:border-[#d4af37] outline-none"
          />
        </div>
        <button
          type="button"
          onClick={openNewForm}
          className="px-3.5 py-2 rounded-lg bg-gradient-to-r from-[#d4af37] to-[#b0870f] hover:from-[#e4bf45] hover:to-[#c29715] text-[#0b0c10] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة موكل وتوكيل</span>
        </button>
      </div>

      {/* Inline Add / Edit Client Form */}
      {isFormOpen && (
        <form
          onSubmit={handleSubmit}
          className="bg-[#151620] border border-[#d4af37]/60 rounded-xl p-4 space-y-3 text-xs text-gray-200"
        >
          <div className="font-bold text-[#ffd700] text-sm">
            {editingClient ? `تعديل بيانات الموكل: ${editingClient.name}` : 'تسجيل موكل جديد وبيانات التوكيل'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="client-form-name" className="block text-gray-300 font-semibold mb-1">
                اسم الموكل / الشركة *
              </label>
              <input
                id="client-form-name"
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                required
                className="w-full bg-[#191a24] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
              />
            </div>
            <div>
              <label htmlFor="client-form-phone" className="block text-gray-300 font-semibold mb-1">
                رقم الهاتف
              </label>
              <input
                id="client-form-phone"
                type="text"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                className="w-full bg-[#191a24] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 tabular-nums focus:border-[#d4af37] outline-none"
              />
            </div>
            <div>
              <label htmlFor="client-form-address" className="block text-gray-300 font-semibold mb-1">
                العنوان / المقر
              </label>
              <input
                id="client-form-address"
                type="text"
                value={address}
                onChange={e => setAddress(e.target.value)}
                className="w-full bg-[#191a24] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="client-form-poa-num" className="block text-gray-300 font-semibold mb-1">
                رقم التوكيل
              </label>
              <input
                id="client-form-poa-num"
                type="text"
                value={poaNumber}
                onChange={e => setPoaNumber(e.target.value)}
                placeholder="مثال: 1945 / أ"
                className="w-full bg-[#191a24] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 tabular-nums focus:border-[#d4af37] outline-none"
              />
            </div>
            <div>
              <label htmlFor="client-form-poa-office" className="block text-gray-300 font-semibold mb-1">
                مكتب التوثيق / الشهر العقاري
              </label>
              <input
                id="client-form-poa-office"
                type="text"
                value={poaOffice}
                onChange={e => setPoaOffice(e.target.value)}
                placeholder="توثيق الجيزة النموذجي"
                className="w-full bg-[#191a24] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
              />
            </div>
            <div>
              <label htmlFor="client-form-poa-type" className="block text-gray-300 font-semibold mb-1">
                نوع التوكيل
              </label>
              <select
                id="client-form-poa-type"
                value={poaType}
                onChange={e => setPoaType(e.target.value as any)}
                className="w-full bg-[#191a24] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
              >
                <option value="عام قضايا">عام قضايا</option>
                <option value="خاص">خاص</option>
                <option value="رسمي شامل">رسمي شامل</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="client-form-notes" className="block text-gray-300 font-semibold mb-1">
              ملاحظات الموكل
            </label>
            <input
              id="client-form-notes"
              type="text"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className="w-full bg-[#191a24] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="px-4 py-1.5 rounded-lg bg-[#222431] text-gray-300 font-semibold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-[#d4af37] hover:bg-[#e5bf45] text-[#0b0c10] font-bold"
            >
              حفظ بيانات الموكل
            </button>
          </div>
        </form>
      )}

      {/* Clients Table */}
      {filteredClients.length === 0 ? (
        <div className="bg-[#13141c] border border-[#2a2c3a] rounded-xl p-10 text-center text-gray-400 text-xs">
          <Users className="w-8 h-8 text-[#d4af37]/60 mx-auto mb-2" />
          <p className="font-semibold text-gray-200">لا يوجد موكلون مطابقون لنتائج البحث</p>
        </div>
      ) : (
        <div className="bg-[#13141c] border border-[#2a2c3a] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#181922] border-b border-[#2a2c3a] text-gray-400">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">اسم الموكل</th>
                  <th className="py-2.5 px-3 font-semibold">الهاتف والعنوان</th>
                  <th className="py-2.5 px-3 font-semibold">بيانات التوكيل</th>
                  <th className="py-2.5 px-3 font-semibold text-center">القضايا المرتبطة</th>
                  <th className="py-2.5 px-3 font-semibold text-left">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222430] text-gray-200">
                {filteredClients.map(client => {
                  const linkedCount = cases.filter(
                    c => c.clientId === client.id || c.clientName === client.name
                  ).length;

                  return (
                    <tr key={client.id} className="hover:bg-[#181924] transition">
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-[#f5ecd0]">{client.name}</div>
                        {client.notes && (
                          <div className="text-[11px] text-gray-400 mt-0.5">{client.notes}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1 tabular-nums">
                          <Phone className="w-3 h-3 text-[#d4af37]" />
                          <span>{client.phone || '—'}</span>
                        </div>
                        {client.address && (
                          <div className="text-[11px] text-gray-400 mt-0.5">{client.address}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1 font-semibold text-gray-100 tabular-nums">
                          <FileBadge className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>{client.poaNumber ? `توكيل ${client.poaNumber}` : 'غير مقيد'}</span>
                          {client.poaType && (
                            <span className="text-[11px] text-gray-400 font-normal">· {client.poaType}</span>
                          )}
                        </div>
                        {client.poaOffice && (
                          <div className="text-[11px] text-gray-400 mt-0.5">{client.poaOffice}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center tabular-nums font-bold text-[#ffd700]">
                        {linkedCount}
                      </td>
                      <td className="py-2.5 px-3 text-left">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditForm(client)}
                            aria-label={`تعديل بيانات ${client.name}`}
                            className="p-1.5 rounded bg-[#1d1f2b] hover:bg-[#2a2d3e] text-gray-300"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-[#d4af37]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteClient(client.id)}
                            aria-label={`حذف ${client.name}`}
                            className="p-1.5 rounded bg-[#1d1f2b] hover:bg-red-950/60 text-gray-400 hover:text-red-400"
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
    </div>
  );
};
