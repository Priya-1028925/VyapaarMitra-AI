import React, { useState } from 'react';
import { Copy, Sparkles, Trash2 } from 'lucide-react';
import type { AppLanguage, Business, CampaignRecord, CampaignType } from '../../types/domain.ts';
import { LANGUAGE_LABELS } from '../../types/domain.ts';
import { generateMarketingCampaign } from '../../services/aiService.ts';
import { createCampaign, deleteCampaign, incrementBusinessAiUsage } from '../../services/firestoreService.ts';
import { StatusNotice } from '../common/UiPrimitives.tsx';

export function MarketingView({
  business,
  uid,
  aiLanguage,
  campaigns,
  onRefresh,
}: {
  business: Business;
  uid: string;
  aiLanguage: AppLanguage;
  campaigns: CampaignRecord[];
  onRefresh: () => Promise<void>;
}) {
  const [campaignType, setCampaignType] = useState<CampaignType>('whatsapp');
  const [language, setLanguage] = useState<AppLanguage>(aiLanguage);
  const [audience, setAudience] = useState('Repeat customers');
  const [offerDetails, setOfferDetails] = useState('');
  const [generating, setGenerating] = useState(false);
  const [preview, setPreview] = useState<{ title: string; content: string; ctaLine: string } | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerDetails.trim()) return;
    setGenerating(true);
    setNotice(null);
    try {
      const result = await generateMarketingCampaign({
        businessName: business.name,
        category: business.category,
        city: business.city,
        campaignType,
        audience: audience.trim(),
        offerDetails: offerDetails.trim(),
        language,
      });
      setPreview(result);
      await incrementBusinessAiUsage(business.id);
    } catch (err) {
      setNotice({ type: 'error', message: err instanceof Error ? err.message : 'Unable to generate campaign.' });
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!preview) return;
    try {
      await createCampaign(business.id, uid, {
        title: preview.title,
        campaignType,
        language,
        content: `${preview.content}\n\n${preview.ctaLine}`.trim(),
        audience,
        status: 'draft',
      });
      setPreview(null);
      setOfferDetails('');
      setNotice({ type: 'success', message: 'Campaign saved to your library.' });
      await onRefresh();
    } catch (err) {
      setNotice({ type: 'error', message: err instanceof Error ? err.message : 'Save failed.' });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0b1c36] tracking-tight">AI Marketing Assistant</h1>
        <p className="text-sm text-slate-500">Draft promotional campaigns, festival messages, and social captions in English, Hindi, or Telugu.</p>
      </div>

      {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleGenerate} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#0b1c36]">Create Campaign Draft</h2>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Format</label>
            <select value={campaignType} onChange={(e) => setCampaignType(e.target.value as CampaignType)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white">
              <option value="whatsapp">WhatsApp Engagement</option>
              <option value="instagram">Instagram Caption</option>
              <option value="offer">Promotional Offer</option>
              <option value="festival">Festival Greeting & Offer</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Output Language</label>
            <select value={language} onChange={(e) => setLanguage(e.target.value as AppLanguage)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white">
              {(Object.keys(LANGUAGE_LABELS) as AppLanguage[]).map((l) => (
                <option key={l} value={l}>{LANGUAGE_LABELS[l]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Target Audience</label>
            <input required value={audience} onChange={(e) => setAudience(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Offer / Message Details</label>
            <textarea required rows={4} value={offerDetails} onChange={(e) => setOfferDetails(e.target.value)} placeholder="Describe the real service, product, or offer you want to promote..." className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
          </div>
          <button type="submit" disabled={generating} className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#0b1c36] text-white text-sm font-medium rounded-lg hover:bg-[#13294b] disabled:opacity-60">
            <Sparkles className="w-4 h-4" />
            {generating ? 'Generating...' : 'Generate Campaign'}
          </button>
        </form>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          {preview ? (
            <div className="space-y-4">
              <p className="text-xs font-medium text-[#0891b2]">Generated Draft · {LANGUAGE_LABELS[language]}</p>
              <h3 className="text-lg font-semibold text-[#0b1c36]">{preview.title}</h3>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap bg-slate-50 border border-slate-100 rounded-lg p-4">{preview.content}</p>
              <p className="text-sm font-medium text-[#0b1c36]">{preview.ctaLine}</p>
              <div className="flex flex-wrap gap-3 pt-2">
                <button type="button" onClick={handleSave} className="px-4 py-2 bg-[#0b1c36] text-white text-sm font-medium rounded-lg">Save to Library</button>
                <button type="button" onClick={() => navigator.clipboard?.writeText(`${preview.content}\n\n${preview.ctaLine}`)} className="inline-flex items-center gap-1.5 px-4 py-2 border border-slate-200 text-slate-700 text-sm rounded-lg hover:bg-slate-50">
                  <Copy className="w-4 h-4" /> Copy Text
                </button>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500 p-8 text-center">
              Describe your offer on the left to generate tailored multilingual marketing copy grounded in your real details.
            </div>
          )}
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="text-base font-semibold text-[#0b1c36]">Saved Campaigns ({campaigns.length})</h2>
        {campaigns.length === 0 ? (
          <p className="text-sm text-slate-500">No saved campaigns yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {campaigns.map((c) => (
              <div key={c.id} className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#0b1c36]">{c.title}</h3>
                    <p className="text-xs text-slate-500 capitalize">{c.campaignType} · {c.audience} · {LANGUAGE_LABELS[c.language]}</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete campaign"
                    onClick={async () => {
                      await deleteCampaign(business.id, c.id);
                      await onRefresh();
                    }}
                    className="text-slate-400 hover:text-red-600 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed line-clamp-5">{c.content}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
