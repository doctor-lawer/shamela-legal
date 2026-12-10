import React, { useState } from 'react';
import { LegalBranch, LegalBook } from '../types/library';
import {
  Tag,
  Plus,
  Trash2,
  Edit2,
  X,
  Check,
  FolderPlus,
  Layers,
  Sparkles
} from 'lucide-react';

interface BranchManagerModalProps {
  branches: LegalBranch[];
  books: LegalBook[];
  isOpen: boolean;
  onClose: () => void;
  onSaveBranches: (branches: LegalBranch[]) => void;
}

export const BranchManagerModal: React.FC<BranchManagerModalProps> = ({
  branches,
  books,
  isOpen,
  onClose,
  onSaveBranches,
}) => {
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchDesc, setNewBranchDesc] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');

  if (!isOpen) return null;

  // Preset suggestions for specialized legal branches
  const branchSuggestions = [
    { name: 'قانون العمل والتأمينات الاجتماعية', desc: 'علاقات العمل الفردية والجماعية والنزاعات العمالية' },
    { name: 'الملكية الفكرية وبراءات الاختراع', desc: 'حقوق المؤلف، العلامات التجارية، والنماذج الصناعية' },
    { name: 'جرائم تقنية المعلومات والأمن السيبراني', desc: 'الجرائم المعلوماتية والأدلة الرقمية والمعاملات الإلكترونية' },
    { name: 'القانون البحري والجوي والتأمين', desc: 'عقود النقل البحري، التأمين البحري، وحوادث الملاحة' },
    { name: 'القانون الدولي الخاص وتنازع القوانين', desc: 'الجنسية، مركز الأجانب، والاختصاص القضائي الدولي' },
    { name: 'التشريعات الضريبية والمالية العامة', desc: 'ضريبة الدخل، القيمة المضافة، والمنازعات الجمركية' }
  ];

  const handleAddBranch = (name: string, desc: string) => {
    if (!name.trim()) return;
    const newBranch: LegalBranch = {
      id: `branch-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name: name.trim(),
      description: desc.trim() || 'فرع قانوني تخصصي',
      color: '#d4af37'
    };
    onSaveBranches([...branches, newBranch]);
    setNewBranchName('');
    setNewBranchDesc('');
  };

  const handleStartEdit = (branch: LegalBranch) => {
    setEditingId(branch.id);
    setEditName(branch.name);
    setEditDesc(branch.description);
  };

  const handleSaveEdit = (branchId: string) => {
    if (!editName.trim()) return;
    const updated = branches.map(b => {
      if (b.id === branchId) {
        return { ...b, name: editName.trim(), description: editDesc.trim() };
      }
      return b;
    });
    onSaveBranches(updated);
    setEditingId(null);
  };

  const handleDeleteBranch = (branchId: string) => {
    const count = books.filter(b => b.branchId === branchId).length;
    if (count > 0) {
      if (!confirm(`هذا الفرع يحتوي على ${count} كتاب. هل أنت متأكد من حذفه؟`)) {
        return;
      }
    }
    const updated = branches.filter(b => b.id !== branchId);
    onSaveBranches(updated);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-[#111218] border border-[#d4af37]/60 rounded-xl shadow-[0_0_25px_rgba(212,175,55,0.25)] overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="bg-[#171822] border-b border-[#2b2d3d] px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-[#272316] border border-[#d4af37]/40">
              <Layers className="w-5 h-5 text-[#ffd700]" />
            </div>
            <div>
              <h3 className="font-bold text-[#f5ecd0] text-base">إدارة الفروع القانونية التخصصية</h3>
              <p className="text-xs text-gray-400">
                إنشاء وتسمية وتعديل فروع المكتبة وتصنيف الكتب
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {/* Add New Branch Form */}
          <div className="bg-[#0b0c10] border border-[#2b2d3d] rounded-lg p-3.5 space-y-3">
            <span className="text-xs font-bold text-[#ffd700] flex items-center gap-1.5">
              <FolderPlus className="w-4 h-4 text-[#d4af37]" />
              إضافة فرع قانوني جديد:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <input
                type="text"
                placeholder="اسم الفرع (مثال: قانون العمل والتأمينات)..."
                value={newBranchName}
                onChange={e => setNewBranchName(e.target.value)}
                className="bg-[#14151e] border border-[#2e3040] focus:border-[#d4af37] rounded px-3 py-2 text-gray-100 outline-none"
              />
              <input
                type="text"
                placeholder="وصف مختصر للفرع والمواضيع..."
                value={newBranchDesc}
                onChange={e => setNewBranchDesc(e.target.value)}
                className="bg-[#14151e] border border-[#2e3040] focus:border-[#d4af37] rounded px-3 py-2 text-gray-100 outline-none"
              />
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => handleAddBranch(newBranchName, newBranchDesc)}
                disabled={!newBranchName.trim()}
                className={`px-4 py-1.5 rounded text-xs font-semibold flex items-center gap-1 transition ${
                  newBranchName.trim()
                    ? 'bg-[#d4af37] hover:bg-[#ffd700] text-black shadow-sm'
                    : 'bg-[#222432] text-gray-500 cursor-not-allowed'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة الفرع للمكتبة</span>
              </button>
            </div>
          </div>

          {/* Quick Suggestions */}
          <div className="space-y-1.5">
            <span className="text-[11px] text-gray-400 font-medium">اقتراحات لفروع قانونية تخصصية:</span>
            <div className="flex flex-wrap gap-1.5">
              {branchSuggestions.map((s, i) => (
                <button
                  key={i}
                  onClick={() => handleAddBranch(s.name, s.desc)}
                  className="text-[11px] px-2.5 py-1 rounded bg-[#161722] hover:bg-[#232434] text-gray-300 hover:text-[#ffd700] border border-[#2a2c3a] transition flex items-center gap-1"
                >
                  <Plus className="w-3 h-3 text-[#d4af37]" />
                  <span>{s.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Existing Branches List */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-gray-300">
              الفروع الحالية في المكتبة ({branches.length}):
            </span>
            <div className="divide-y divide-[#1e202a] border border-[#252735] rounded-lg overflow-hidden bg-[#0c0d12]">
              {branches.map(branch => {
                const bookCount = books.filter(b => b.branchId === branch.id).length;
                const isEditing = editingId === branch.id;

                return (
                  <div key={branch.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                    {isEditing ? (
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={e => setEditName(e.target.value)}
                          className="bg-[#14151e] border border-[#d4af37] rounded px-2 py-1 text-gray-100 outline-none"
                        />
                        <input
                          type="text"
                          value={editDesc}
                          onChange={e => setEditDesc(e.target.value)}
                          className="bg-[#14151e] border border-[#d4af37] rounded px-2 py-1 text-gray-100 outline-none"
                        />
                      </div>
                    ) : (
                      <div className="space-y-0.5 flex-1">
                        <div className="flex items-center gap-2">
                          <Tag className="w-3.5 h-3.5 text-[#ffd700]" />
                          <span className="font-bold text-gray-100 text-sm">{branch.name}</span>
                          <span className="text-[10px] bg-[#222432] text-gray-300 px-1.5 py-0.5 rounded font-mono border border-[#303344]">
                            {bookCount} كتب
                          </span>
                        </div>
                        {branch.description && (
                          <p className="text-[11px] text-gray-400">{branch.description}</p>
                        )}
                      </div>
                    )}

                    <div className="flex items-center gap-1 shrink-0">
                      {isEditing ? (
                        <>
                          <button
                            onClick={() => handleSaveEdit(branch.id)}
                            className="p-1.5 text-emerald-400 hover:bg-[#1a1c28] rounded"
                            title="حفظ"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="p-1.5 text-gray-400 hover:bg-[#1a1c28] rounded"
                            title="إلغاء"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => handleStartEdit(branch)}
                            className="p-1.5 text-gray-400 hover:text-[#ffd700] hover:bg-[#1a1c28] rounded transition"
                            title="تعديل الاسم والوصف"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteBranch(branch.id)}
                            className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-[#1a1c28] rounded transition"
                            title="حذف الفرع"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-[#171822] border-t border-[#2b2d3d] px-5 py-3 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-1.5 bg-[#252736] hover:bg-[#303346] text-gray-200 text-xs font-semibold rounded transition"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
