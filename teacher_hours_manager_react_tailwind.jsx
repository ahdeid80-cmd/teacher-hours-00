import React, { useEffect, useMemo, useState } from "react";

// Teacher Hours Manager — React + Tailwind (single-file component)
// - Default-exported React component. Tailwind classes are used for styling.
// - Uses localStorage for persistence. Includes: language toggle (AR/EN), institute management,
//   entry creation/editing, monthly private summary (USD total), monthly official summary + annual,
//   editable entries list, export/import JSON, simple charts (recharts), small animations (framer-motion).
// Note: This file expects Tailwind, framer-motion, lucide-react and recharts installed in the host app.

import { motion, AnimatePresence } from "framer-motion";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { IconSettings, IconDownload, IconUpload, IconPlus, IconTrash, IconEdit, IconGlobe } from "lucide-react";

const LS_KEY = "teacher_hours_react_v1";

const defaultState = {
  language: "ar",
  exchangeRate: 15000,
  institutes: [],
  entries: [],
};

function uid(prefix = "id_") {
  return prefix + Math.random().toString(36).slice(2, 9);
}

function loadState() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return structuredClone(defaultState);
    return { ...defaultState, ...JSON.parse(raw) };
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState(state) {
  localStorage.setItem(LS_KEY, JSON.stringify(state));
}

const i18n = {
  ar: {
    appTitle: "إدارة ساعات التدريس",
    addInstitute: "أضف معهد",
    start: "ابدأ",
    language: "اللغة",
    exchange: "سعر الصرف (LBP → USD)",
    date: "التاريخ",
    institute: "المعهد",
    hours: "الساعات / الحصص",
    note: "ملاحظة",
    save: "حفظ",
    privateSummary: "المعاهد الخاصة — شهري",
    officialSummary: "المعاهد الرسمية — شهري/سنوي",
    export: "تصدير",
    import: "استيراد",
    settings: "إعدادات",
    edit: "تعديل",
    delete: "حذف",
    entries: "الإدخالات",
  },
  en: {
    appTitle: "Teacher Hours Manager",
    addInstitute: "Add Institute",
    start: "Start",
    language: "Language",
    exchange: "LBP → USD rate",
    date: "Date",
    institute: "Institute",
    hours: "Hours / Sessions",
    note: "Note",
    save: "Save",
    privateSummary: "Private Institutes — Monthly",
    officialSummary: "Official Institutes — Monthly/Annual",
    export: "Export",
    import: "Import",
    settings: "Settings",
    edit: "Edit",
    delete: "Delete",
    entries: "Entries",
  },
};

export default function TeacherHoursManager() {
  const [state, setState] = useState(() => loadState());
  const [activePage, setActivePage] = useState("main");
  const [showSettings, setShowSettings] = useState(false);
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [monthOfficial, setMonthOfficial] = useState(() => new Date().toISOString().slice(0, 7));
  const [editingEntry, setEditingEntry] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => saveState(state), [state]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(id);
  }, [toast]);

  const t = (k) => i18n[state.language][k] || k;

  // derived
  const institutesById = useMemo(() => {
    const map = {};
    state.institutes.forEach((i) => (map[i.id] = i));
    return map;
  }, [state.institutes]);

  function addInstitute() {
    const inst = { id: uid("inst_"), name: state.language === "ar" ? "معهد جديد" : "New Institute", type: "private", currency: "LBP", rate: 0 };
    setState((s) => ({ ...s, institutes: [...s.institutes, inst] }));
    setToast((state.language === "ar") ? "تمت إضافة معهد" : "Institute added");
  }

  function removeInstitute(id) {
    setState((s) => ({ ...s, institutes: s.institutes.filter((x) => x.id !== id), entries: s.entries.filter((e) => e.instituteId !== id) }));
  }

  function saveInstitute(updated) {
    setState((s) => ({ ...s, institutes: s.institutes.map((i) => (i.id === updated.id ? updated : i)) }));
  }

  function saveEntry(entry) {
    if (entry.id) {
      setState((s) => ({ ...s, entries: s.entries.map((e) => (e.id === entry.id ? entry : e)) }));
    } else {
      entry.id = uid("e_");
      setState((s) => ({ ...s, entries: [entry, ...s.entries] }));
    }
    setEditingEntry(null);
    setToast(state.language === "ar" ? "تم حفظ الحصة" : "Entry saved");
  }

  function deleteEntry(id) {
    setState((s) => ({ ...s, entries: s.entries.filter((e) => e.id !== id) }));
    setToast(state.language === "ar" ? "حُذفت الحصة" : "Entry deleted");
  }

  // Summaries
  function summarize(entriesList, instFilterIds) {
    const byInst = {};
    entriesList.forEach((e) => {
      const inst = institutesById[e.instituteId];
      if (!inst) return;
      if (!instFilterIds.includes(inst.id)) return;
      byInst[inst.id] = byInst[inst.id] || { inst, hours: 0, amountLBP: 0, amountUSD: 0 };
      byInst[inst.id].hours += e.hours;
      if (inst.currency === "USD") byInst[inst.id].amountUSD += e.hours * inst.rate;
      else byInst[inst.id].amountLBP += e.hours * inst.rate;
    });
    return Object.values(byInst).map((b) => {
      const usdFromLBP = b.amountLBP / state.exchangeRate;
      const totalUSD = b.amountUSD + usdFromLBP;
      return { name: b.inst.name, hours: b.hours, totalUSD };
    });
  }

  const privateInstIds = useMemo(() => state.institutes.filter((i) => i.type === "private").map((i) => i.id), [state.institutes]);
  const officialInstIds = useMemo(() => state.institutes.filter((i) => i.type === "official").map((i) => i.id), [state.institutes]);

  const entriesThisMonth = state.entries.filter((e) => e.date.slice(0, 7) === month);
  const entriesThisMonthOfficial = state.entries.filter((e) => e.date.slice(0, 7) === monthOfficial);

  const privateSummary = summarize(entriesThisMonth, privateInstIds);
  const officialSummary = summarize(entriesThisMonthOfficial, officialInstIds);

  const officialYearSummary = summarize(state.entries, officialInstIds);

  const privateTotalUSD = privateSummary.reduce((s, i) => s + i.totalUSD, 0);

  // charts data (private monthly by institute)
  const chartData = privateSummary.map((p) => ({ name: p.name, value: Math.round(p.totalUSD) }));

  // Export / Import
  function exportJSON() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "teacher_hours_backup.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  function importJSON(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const obj = JSON.parse(e.target.result);
        setState((s) => ({ ...s, ...obj }));
        setToast(state.language === "ar" ? "تم الاستيراد" : "Imported");
      } catch (err) {
        setToast(state.language === "ar" ? "ملف غير صالح" : "Invalid file");
      }
    };
    reader.readAsText(file);
  }

  // UI
  return (
    <div className={`min-h-screen p-6 bg-gradient-to-br from-slate-900 to-slate-800 ${state.language === "ar" ? "rtl" : ""}`}>
      <header className="max-w-6xl mx-auto flex items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-sky-400 flex items-center justify-center shadow-lg">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect width="24" height="24" rx="5" fill="white" opacity="0.06" />
              <path d="M6 15h12M6 11h8" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              <circle cx="18" cy="7" r="2" fill="white"/>
            </svg>
          </div>
          <div>
            <h1 className="text-white text-xl font-semibold">{t("appTitle")}</h1>
            <p className="text-slate-300 text-sm">{state.institutes.length} {state.language === "ar" ? "معهد" : "institutes"}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 bg-slate-800 p-2 rounded-lg">
            <IconGlobe className="w-5 h-5 text-slate-300" />
            <select
              value={state.language}
              onChange={(e) => setState((s) => ({ ...s, language: e.target.value }))}
              className="bg-transparent text-slate-200 outline-none"
            >
              <option value="ar">العربية</option>
              <option value="en">English</option>
            </select>
          </div>

          <button onClick={() => setShowSettings(true)} className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700">
            <IconSettings className="w-5 h-5 text-slate-200" />
          </button>

          <button onClick={exportJSON} className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700" title={t("export")}>
            <IconDownload className="w-5 h-5 text-slate-200" />
          </button>

          <label className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer">
            <input type="file" accept="application/json" onChange={(e) => importJSON(e.target.files[0])} className="hidden" />
            <IconUpload className="w-5 h-5 text-slate-200" />
          </label>
        </div>
      </header>

      <main className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* left - entry + institutes */}
        <section className="col-span-1 bg-slate-900 p-4 rounded-2xl shadow-md">
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mb-4">
            <h2 className="text-slate-100 font-medium mb-2">{t("entry") || t("save")}</h2>
            <EntryForm
              institutes={state.institutes}
              onSave={saveEntry}
              editing={editingEntry}
              onCancel={() => setEditingEntry(null)}
              language={state.language}
            />
          </motion.div>

          <div className="mt-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-slate-100 font-medium">{t("institutes") || t("addInstitute")}</h3>
              <button onClick={addInstitute} className="inline-flex items-center gap-2 bg-indigo-600 px-3 py-1 rounded-lg shadow hover:opacity-95">
                <IconPlus className="w-4 h-4 text-white" /> <span className="text-white text-sm">{t("addInstitute")}</span>
              </button>
            </div>

            <div className="space-y-3">
              {state.institutes.map((inst) => (
                <InstituteCard key={inst.id} inst={inst} onRemove={() => removeInstitute(inst.id)} onSave={saveInstitute} language={state.language} />
              ))}
            </div>
          </div>
        </section>

        {/* middle - private summary & chart */}
        <section className="col-span-1 lg:col-span-1 bg-slate-900 p-4 rounded-2xl shadow-md">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-slate-100 font-medium">{t("privateSummary")}</h3>
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="bg-slate-800 p-2 rounded-md" />
          </div>

          <div className="space-y-2">
            {privateSummary.length === 0 ? (
              <p className="text-slate-400">{state.language === "ar" ? "لا إدخالات" : "No entries"}</p>
            ) : (
              privateSummary.map((p) => (
                <div key={p.name} className="flex items-center justify-between">
                  <div>
                    <div className="text-slate-100 font-medium">{p.name}</div>
                    <div className="text-slate-400 text-sm">{p.hours} {state.language === "ar" ? "ساعات" : "hrs"}</div>
                  </div>
                  <div className="text-indigo-300 font-semibold">${p.totalUSD.toFixed(2)}</div>
                </div>
              ))
            )}
          </div>

          <div className="mt-4 h-40">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData.length ? chartData : [{ name: state.language === "ar" ? "لا بيانات" : "No Data", value: 0 }]}>
                <XAxis dataKey="name" hide={chartData.length === 0} />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 border-t border-slate-800 pt-3 flex items-center justify-between">
            <div className="text-slate-400">{state.language === "ar" ? "الإجمالي (USD)" : "Total (USD)"}</div>
            <div className="text-indigo-300 font-semibold">${privateTotalUSD.toFixed(2)}</div>
          </div>
        </section>

        {/* right - official summaries + entries list */}
        <section className="col-span-1 lg:col-span-1 bg-slate-900 p-4 rounded-2xl shadow-md">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-slate-100 font-medium">{t("officialSummary")}</h3>
            <input type="month" value={monthOfficial} onChange={(e) => setMonthOfficial(e.target.value)} className="bg-slate-800 p-2 rounded-md" />
          </div>

          <div className="space-y-2 mb-3">
            {officialSummary.length === 0 ? (
              <p className="text-slate-400">{state.language === "ar" ? "لا إدخالات" : "No entries"}</p>
            ) : (
              officialSummary.map((p) => (
                <div key={p.name} className="flex items-center justify-between">
                  <div>
                    <div className="text-slate-100 font-medium">{p.name}</div>
                    <div className="text-slate-400 text-sm">{p.hours} {state.language === "ar" ? "ساعات" : "hrs"}</div>
                  </div>
                  <div className="text-indigo-300 font-semibold">${p.totalUSD.toFixed(2)}</div>
                </div>
              ))
            )}
          </div>

          <div className="border-t border-slate-800 pt-3">
            <h4 className="text-slate-200 font-medium mb-2">{state.language === "ar" ? "الملخص السنوي (المعاهد الرسمية)" : "Annual summary (official)"}</h4>
            <div className="space-y-2">
              {officialYearSummary.length === 0 ? (
                <p className="text-slate-400">{state.language === "ar" ? "لا بيانات سنوية" : "No annual data"}</p>
              ) : (
                officialYearSummary.map((p) => (
                  <div key={p.name} className="flex items-center justify-between">
                    <div className="text-slate-100">{p.name}</div>
                    <div className="text-indigo-300 font-semibold">${p.totalUSD.toFixed(2)}</div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-4 border-t border-slate-800 pt-3">
            <h4 className="text-slate-200 font-medium">{t("entries")}</h4>
            <div className="mt-2 space-y-2 max-h-48 overflow-auto">
              {state.entries.length === 0 ? (
                <p className="text-slate-400">{state.language === "ar" ? "لا إدخالات" : "No entries"}</p>
              ) : (
                state.entries.slice(0, 100).map((e) => {
                  const inst = institutesById[e.instituteId] || { name: state.language === "ar" ? "(محذوف)" : "(deleted)" };
                  return (
                    <div key={e.id} className="flex items-center justify-between bg-slate-800 p-2 rounded-md">
                      <div>
                        <div className="text-slate-100 font-medium">{inst.name}</div>
                        <div className="text-slate-400 text-xs">{e.date} • {e.hours} {state.language === "ar" ? "ساعات" : "hrs"}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button onClick={() => setEditingEntry(e)} className="p-2 rounded bg-slate-700 hover:bg-slate-600"><IconEdit className="w-4 h-4 text-slate-200" /></button>
                        <button onClick={() => deleteEntry(e.id)} className="p-2 rounded bg-red-600 hover:opacity-90"><IconTrash className="w-4 h-4 text-white" /></button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>
      </main>

      {/* settings modal */}
      <AnimatePresence>
        {showSettings && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="absolute inset-0 bg-black/60" onClick={() => setShowSettings(false)}></div>
            <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }} className="relative z-10 w-full max-w-md bg-slate-900 rounded-2xl p-6 shadow-2xl">
              <h3 className="text-slate-100 font-semibold mb-4">{t("settings")}</h3>
              <div className="space-y-3">
                <label className="block text-slate-300 text-sm">{t("exchange")}</label>
                <input type="number" value={state.exchangeRate} onChange={(e) => setState((s) => ({ ...s, exchangeRate: Number(e.target.value) }))} className="w-full bg-slate-800 p-2 rounded-md" />
                <div className="flex items-center justify-end gap-2 mt-4">
                  <button onClick={() => setShowSettings(false)} className="px-3 py-1 rounded bg-slate-700">{state.language === "ar" ? "إغلاق" : "Close"}</button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* toast */}
      {toast && (
        <div className="fixed left-1/2 -translate-x-1/2 bottom-8 bg-indigo-600 text-white px-4 py-2 rounded-lg shadow">{toast}</div>
      )}
    </div>
  );
}

// --- Subcomponents ---
function EntryForm({ institutes, onSave, editing, onCancel, language }) {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [instituteId, setInstituteId] = useState(institutes[0]?.id || "");
  const [hours, setHours] = useState(1);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (editing) {
      setDate(editing.date);
      setInstituteId(editing.instituteId || (institutes[0] && institutes[0].id) || "");
      setHours(editing.hours);
      setNote(editing.note || "");
    }
  }, [editing]);

  useEffect(() => {
    if (!editing) {
      setInstituteId(institutes[0]?.id || "");
    }
  }, [institutes]);

  function submit() {
    if (!date || !instituteId) return alert(language === "ar" ? "اختر التاريخ والمعهد" : "Please choose date and institute");
    onSave({ id: editing?.id, date, instituteId, hours: Number(hours), note });
    setDate(new Date().toISOString().slice(0, 10));
    setHours(1);
    setNote("");
  }

  return (
    <div>
      <label className="text-slate-400 text-sm">{language === "ar" ? "التاريخ" : "Date"}</label>
      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full bg-slate-800 p-2 rounded-md mb-2" />

      <label className="text-slate-400 text-sm">{language === "ar" ? "المعهد" : "Institute"}</label>
      <select value={instituteId} onChange={(e) => setInstituteId(e.target.value)} className="w-full bg-slate-800 p-2 rounded-md mb-2">
        {institutes.map((i) => (
          <option key={i.id} value={i.id}>{i.name} — {i.rate} {i.currency}</option>
        ))}
      </select>

      <label className="text-slate-400 text-sm">{language === "ar" ? "الساعات" : "Hours"}</label>
      <input type="number" min="0" step="0.5" value={hours} onChange={(e) => setHours(e.target.value)} className="w-full bg-slate-800 p-2 rounded-md mb-2" />

      <label className="text-slate-400 text-sm">{language === "ar" ? "ملاحظة" : "Note"}</label>
      <input type="text" value={note} onChange={(e) => setNote(e.target.value)} className="w-full bg-slate-800 p-2 rounded-md mb-3" />

      <div className="flex items-center gap-2">
        <button onClick={submit} className="flex-1 bg-indigo-600 px-3 py-2 rounded-lg text-white">{language === "ar" ? "حفظ" : "Save"}</button>
        {editing && <button onClick={onCancel} className="px-3 py-2 rounded-lg bg-slate-700">{language === "ar" ? "إلغاء" : "Cancel"}</button>}
      </div>
    </div>
  );
}

function InstituteCard({ inst, onRemove, onSave, language }) {
  const [local, setLocal] = useState(inst);
  useEffect(() => setLocal(inst), [inst]);
  return (
    <div className="bg-slate-800 p-3 rounded-lg flex items-center gap-2">
      <div className="flex-1">
        <input className="w-full bg-transparent outline-none text-slate-100" value={local.name} onChange={(e) => setLocal({ ...local, name: e.target.value })} />
        <div className="flex gap-2 mt-2">
          <select value={local.type} onChange={(e) => setLocal({ ...local, type: e.target.value })} className="bg-slate-700 p-1 rounded">
            <option value="private">{language === "ar" ? "خاص" : "Private"}</option>
            <option value="official">{language === "ar" ? "رسمي" : "Official"}</option>
          </select>
          <input value={local.currency} onChange={(e) => setLocal({ ...local, currency: e.target.value })} className="bg-slate-700 p-1 rounded w-20 text-center" />
          <input type="number" value={local.rate} onChange={(e) => setLocal({ ...local, rate: Number(e.target.value) })} className="bg-slate-700 p-1 rounded w-28 text-right" />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <button onClick={() => onSave(local)} className="bg-indigo-600 p-2 rounded"><IconEdit className="w-4 h-4 text-white" /></button>
        <button onClick={onRemove} className="bg-red-600 p-2 rounded"><IconTrash className="w-4 h-4 text-white" /></button>
      </div>
    </div>
  );
}
