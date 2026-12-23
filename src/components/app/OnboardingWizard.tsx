import React, { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import type { AppLanguage, Business, IndustryCategory } from '../../types/domain.ts';
import { INDUSTRY_DEFAULT_MODULES, INDUSTRY_LABELS, LANGUAGE_LABELS } from '../../types/domain.ts';
import { createBusinessWorkspace, seedSampleBusinessData } from '../../services/firestoreService.ts';
import { StatusNotice } from '../common/UiPrimitives.tsx';

export function OnboardingWizard({
  user,
  onComplete,
}: {
  user: { uid: string; email: string; displayName: string };
  onComplete: (business: Business) => void;
}) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<IndustryCategory>('beauty');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [uiLanguage, setUiLanguage] = useState<AppLanguage>('en');
  const [aiLanguage, setAiLanguage] = useState<AppLanguage>('en');
  const [includeSample, setIncludeSample] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Please enter your business name (at least 2 characters).');
      return;
    }
    if (city.trim().length < 2) {
      setError('Please enter your city.');
      return;
    }
    setSubmitting(true);
    try {
      const biz = await createBusinessWorkspace({
        ownerId: user.uid,
        ownerEmail: user.email,
        ownerName: user.displayName,
        name: name.trim(),
        category,
        city: city.trim(),
        phone: phone.trim() || undefined,
        uiLanguage,
        aiLanguage,
      });
      if (includeSample) {
        await seedSampleBusinessData(biz.id, user.uid, category);
        biz.sampleDataLoaded = true;
      }
      onComplete(biz);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create business workspace.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl p-6 sm:p-10">
        <div className="mb-8">
          <p className="text-xs font-medium text-[#0891b2] mb-2">Workspace Setup</p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#0b1c36] tracking-tight mb-2">
            Set up your VyapaarMitra AI workspace
          </h1>
          <p className="text-sm text-slate-600">
            Modules and defaults adapt to your business category. Your data stays isolated to your business account.
          </p>
        </div>

        {error && (
          <div className="mb-6">
            <StatusNotice type="error" message={error} onDismiss={() => setError('')} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-800 mb-1.5" htmlFor="biz-name">
                Business name
              </label>
              <input
                id="biz-name"
                type="text"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Kavya Hair & Skin Studio"
                className="w-full border border-slate-200 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0891b2]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-800 mb-1.5" htmlFor="biz-city">
                City
              </label>
              <input
                id="biz-city"
                type="text"
                required
                maxLength={80}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Hyderabad"
                className="w-full border border-slate-200 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0891b2]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-800 mb-1.5" htmlFor="biz-phone">
                Business phone (optional)
              </label>
              <input
                id="biz-phone"
                type="tel"
                maxLength={24}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98490 00000"
                className="w-full border border-slate-200 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0891b2]"
              />
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-800 mb-2">Business category</span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {(Object.keys(INDUSTRY_LABELS) as IndustryCategory[]).map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`text-left border rounded-lg px-3.5 py-2.5 text-sm transition-colors ${
                      active
                        ? 'border-[#0891b2] bg-cyan-50/60 text-[#0b1c36] font-medium'
                        : 'border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate">{INDUSTRY_LABELS[cat]}</span>
                      {active && <Check className="w-3.5 h-3.5 text-[#0891b2] shrink-0" />}
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Default modules: {INDUSTRY_DEFAULT_MODULES[category].join(', ').replaceAll('_', ' ')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-800 mb-1.5" htmlFor="ui-lang">
                Interface language
              </label>
              <select
                id="ui-lang"
                value={uiLanguage}
                onChange={(e) => setUiLanguage(e.target.value as AppLanguage)}
                className="w-full border border-slate-200 rounded-lg px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:border-[#0891b2]"
              >
                {(Object.keys(LANGUAGE_LABELS) as AppLanguage[]).map((lang) => (
                  <option key={lang} value={lang}>
                    {LANGUAGE_LABELS[lang]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-800 mb-1.5" htmlFor="ai-lang">
                AI conversation language
              </label>
              <select
                id="ai-lang"
                value={aiLanguage}
                onChange={(e) => setAiLanguage(e.target.value as AppLanguage)}
                className="w-full border border-slate-200 rounded-lg px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:border-[#0891b2]"
              >
                {(Object.keys(LANGUAGE_LABELS) as AppLanguage[]).map((lang) => (
                  <option key={lang} value={lang}>
                    {LANGUAGE_LABELS[lang]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-start gap-3 p-4 border border-slate-200 rounded-lg bg-slate-50 cursor-pointer">
            <input
              type="checkbox"
              checked={includeSample}
              onChange={(e) => setIncludeSample(e.target.checked)}
              className="mt-0.5 accent-[#0891b2]"
            />
            <span className="text-sm text-slate-700">
              Load clearly labeled sample records (3 customers, 2 appointments, 1 order, 1 inventory item, 1 follow-up) so you can explore the workspace immediately. You can delete them anytime.
            </span>
          </label>

          <div className="flex items-center justify-end pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#0b1c36] text-white text-sm font-medium rounded-lg hover:bg-[#13294b] transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {submitting ? 'Creating workspace...' : 'Launch Workspace'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
