import React, { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronRight,
  Globe,
  Menu,
  MessageSquare,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import type { AppLanguage, IndustryCategory } from '../../types/domain.ts';
import { INDUSTRY_LABELS, LANGUAGE_LABELS, PLANS } from '../../types/domain.ts';
import { t } from '../../i18n/translations.ts';
import { submitDemoRequest } from '../../services/firestoreService.ts';
import { formatInr, SafeImage, StatusNotice } from '../common/UiPrimitives.tsx';

export type PublicPage =
  | 'home'
  | 'features'
  | 'industries'
  | 'pricing'
  | 'demo'
  | 'book-demo'
  | 'resources'
  | 'about'
  | 'legal'
  | 'auth';

const HERO_IMG = '/src/assets/images/hero_indian_business_1798029750259.jpg';
const SALON_IMG = '/src/assets/images/business_salon_interior_1798029751989.jpg';
const BOUTIQUE_IMG = '/src/assets/images/business_boutique_interior_1798029749932.jpg';
const RETAIL_IMG = '/src/assets/images/business_retail_store_1798029751482.jpg';

const SANDBOX_DATA: Record<
  'beauty' | 'boutique' | 'retail' | 'education',
  {
    name: string;
    city: string;
    customers: Array<{ name: string; segment: string; visits: number; spend: number; lang: string }>;
    schedule: Array<{ time: string; customer: string; item: string; status: string }>;
    followupSample: Record<AppLanguage, string>;
  }
> = {
  beauty: {
    name: 'Sample — Tara Hair & Skin Studio',
    city: 'Hyderabad',
    customers: [
      { name: 'Ananya Reddy', segment: 'Regular', visits: 6, spend: 11200, lang: 'Telugu' },
      { name: 'Priya Sharma', segment: 'Inactive', visits: 2, spend: 3400, lang: 'Hindi' },
      { name: 'Meera Nair', segment: 'Enquiry', visits: 0, spend: 0, lang: 'English' },
    ],
    schedule: [
      { time: '10:30', customer: 'Ananya Reddy', item: 'Hair Spa & Blowdry', status: 'Confirmed' },
      { time: '13:00', customer: 'Meera Nair', item: 'Bridal Trial Consultation', status: 'Pending' },
    ],
    followupSample: {
      en: 'Namaste Priya, it has been 45 days since your last haircut at Tara Studio. Reply anytime if you would like to reserve a slot this week.',
      hi: 'नमस्ते प्रिया जी, तारा स्टूडियो में आपके पिछले विज़िट को 45 दिन हो गए हैं। इस सप्ताह स्लॉट बुक करने के लिए बेझिझक रिप्लाई करें।',
      te: 'నమస్తే ప్రియ గారు, తారా స్టూడియోలో మీ చివరి విజిట్ అయి 45 రోజులైంది. ఈ వారం స్లాట్ రిజర్వ్ చేసుకోవాలంటే ఎప్పుడైనా రిప్లై చేయండి.',
    },
  },
  boutique: {
    name: 'Sample — Nila Handloom Boutique',
    city: 'Secunderabad',
    customers: [
      { name: 'Lakshmi Devi', segment: 'Regular', visits: 5, spend: 28500, lang: 'Telugu' },
      { name: 'Kavita Verma', segment: 'Inactive', visits: 1, spend: 5600, lang: 'Hindi' },
      { name: 'Sneha Kulkarni', segment: 'New', visits: 1, spend: 4200, lang: 'English' },
    ],
    schedule: [
      { time: '11:00', customer: 'Lakshmi Devi', item: 'Silk Saree Draping Fitting', status: 'Confirmed' },
      { time: '16:30', customer: 'Sneha Kulkarni', item: 'Blouse Alteration Pickup', status: 'Pending' },
    ],
    followupSample: {
      en: 'Hello Kavita, new cotton-silk festive arrivals are in stock at Nila Boutique. Let us know if you would like photos on WhatsApp.',
      hi: 'नमस्ते कविता जी, नीला बुटीक में नया फेस्टिव कलेक्शन आ गया है। यदि आप WhatsApp पर फ़ोटो देखना चाहती हैं तो बताएँ।',
      te: 'నమస్తే కవిత గారు, నీలా బుటిక్‌లో కొత్త పండుగ కలెక్షన్ వచ్చింది. WhatsAppలో ఫోటోలు కావాలంటే తెలియజేయండి.',
    },
  },
  retail: {
    name: 'Sample — Arogya Daily Essentials',
    city: 'Bengaluru',
    customers: [
      { name: 'Suresh Rao', segment: 'Regular', visits: 8, spend: 16400, lang: 'Telugu' },
      { name: 'Rohit Gupta', segment: 'Enquiry', visits: 0, spend: 0, lang: 'Hindi' },
      { name: 'Divya Menon', segment: 'Inactive', visits: 2, spend: 3800, lang: 'English' },
    ],
    schedule: [
      { time: '12:00', customer: 'Suresh Rao', item: 'Monthly Refill Order #1042', status: 'Paid' },
      { time: '15:15', customer: 'Rohit Gupta', item: 'Bulk Hamper Quote Review', status: 'Pending' },
    ],
    followupSample: {
      en: 'Hi Divya, thank you for shopping at Arogya Essentials. Your monthly organic refill reminder is ready whenever you need to reorder.',
      hi: 'नमस्ते दिव्या जी, आरोग्य एसेंशियल्स से खरीदारी के लिए धन्यवाद। जब भी आपको मासिक रिफ़िल चाहिए हो, हमें बताएँ।',
      te: 'నమస్తే దివ్య గారు, ఆరోగ్య ఎసెన్షియల్స్‌లో షాపింగ్ చేసినందుకు ధన్యవాదాలు. మీ నెలవారీ ఆర్డర్ కోసం ఎప్పుడైనా మెసేజ్ చేయండి.',
    },
  },
  education: {
    name: 'Sample — Vidya Scholars Academy',
    city: 'Warangal',
    customers: [
      { name: 'Harish Kumar', segment: 'Regular', visits: 12, spend: 18000, lang: 'Telugu' },
      { name: 'Neha Joshi', segment: 'Enquiry', visits: 0, spend: 0, lang: 'Hindi' },
      { name: 'Arjun Iyer', segment: 'New', visits: 1, spend: 3500, lang: 'English' },
    ],
    schedule: [
      { time: '09:30', customer: 'Neha Joshi', item: 'Parent Counselling Session', status: 'Confirmed' },
      { time: '17:00', customer: 'Arjun Iyer', item: 'Evening Batch Orientation', status: 'Pending' },
    ],
    followupSample: {
      en: 'Namaste Neha, seats for the new weekend batch at Vidya Scholars Academy are open for review. Reply if you would like the fee timetable.',
      hi: 'नमस्ते नेहा जी, विद्या स्कॉलर्स अकादमी के नए वीकेंड बैच की जानकारी उपलब्ध है। फ़ीस और समय जानने के लिए रिप्लाई करें।',
      te: 'నమస్తే నేహా గారు, విద్యా స్కాలర్స్ అకాడమీ కొత్త వీకెండ్ బ్యాచ్ వివరాలు సిద్ధంగా ఉన్నాయి. ఫీజు, టైమింగ్స్ కోసం రిప్లై చేయండి.',
    },
  },
};

const HELP_ARTICLES = [
  {
    category: 'Getting Started',
    title: 'How to isolate multiple business branches or workspaces',
    body: 'Each business workspace lives under its own tenant path in Cloud Firestore with role-based member access. Owners can configure category modules, UI language, and AI response language independently.',
  },
  {
    category: 'Multilingual AI',
    title: 'Using English, Hindi, and Telugu independently',
    body: 'Choose your preferred interface language for navigation and buttons, while keeping AI drafts and assistant replies in your customers’ language (English, Hindi, or Telugu).',
  },
  {
    category: 'Smart Follow-ups',
    title: 'How human approval works before sending WhatsApp messages',
    body: 'VyapaarMitra AI never sends automatic spam messages. Every AI-generated draft is queued for your review, edit, and approval before opening WhatsApp manually with wa.me.',
  },
  {
    category: 'Billing & Payments',
    title: 'How Razorpay Test Mode works before live credentials',
    body: 'Until live merchant keys are added to server environment secrets, subscription upgrades run safely in Test Mode without charging real cards or UPI accounts.',
  },
  {
    category: 'Privacy & Consent',
    title: 'Managing customer WhatsApp and marketing consent',
    body: 'Every customer record stores explicit WhatsApp and marketing opt-in flags plus one-click deletion controls to honour customer data deletion requests.',
  },
];

export function PublicSite({
  page,
  setPage,
  uiLanguage,
  setUiLanguage,
  onSignIn,
  signingIn,
  authError,
  isAuthenticated,
  onEnterWorkspace,
}: {
  page: PublicPage;
  setPage: (p: PublicPage) => void;
  uiLanguage: AppLanguage;
  setUiLanguage: (l: AppLanguage) => void;
  onSignIn: () => void;
  signingIn: boolean;
  authError: string;
  isAuthenticated: boolean;
  onEnterWorkspace: () => void;
}) {
  const strings = t(uiLanguage);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [sandboxIndustry, setSandboxIndustry] = useState<'beauty' | 'boutique' | 'retail' | 'education'>('beauty');
  const [helpSearch, setHelpSearch] = useState('');

  // Book Demo / Contact form state
  const [leadName, setLeadName] = useState('');
  const [leadBusiness, setLeadBusiness] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadCity, setLeadCity] = useState('');
  const [leadIndustry, setLeadIndustry] = useState<IndustryCategory>('beauty');
  const [leadLang, setLeadLang] = useState<AppLanguage>('en');
  const [leadMessage, setLeadMessage] = useState('');
  const [leadSubmitting, setLeadSubmitting] = useState(false);
  const [leadStatus, setLeadStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const navigate = (target: PublicPage) => {
    setPage(target);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLeadSubmit = async (e: React.FormEvent, requestType: 'demo' | 'contact') => {
    e.preventDefault();
    setLeadStatus(null);
    if (leadName.trim().length < 2 || !leadEmail.includes('@')) {
      setLeadStatus({ type: 'error', message: 'Please enter a valid name and email address.' });
      return;
    }
    setLeadSubmitting(true);
    try {
      await submitDemoRequest({
        name: leadName.trim(),
        businessName: leadBusiness.trim() || undefined,
        phone: leadPhone.trim() || undefined,
        email: leadEmail.trim(),
        city: leadCity.trim() || undefined,
        industry: leadIndustry,
        preferredLanguage: leadLang,
        message: leadMessage.trim() || undefined,
        requestType,
      });
      setLeadStatus({
        type: 'success',
        message:
          requestType === 'demo'
            ? 'Your demo request has been recorded. Our team will reach out in your preferred language.'
            : 'Thank you for contacting VyapaarMitra AI. Your message has been saved.',
      });
      setLeadName('');
      setLeadBusiness('');
      setLeadEmail('');
      setLeadPhone('');
      setLeadCity('');
      setLeadMessage('');
    } catch (err) {
      setLeadStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to submit request. Please try again.',
      });
    } finally {
      setLeadSubmitting(false);
    }
  };

  const activeSandbox = SANDBOX_DATA[sandboxIndustry];
  const filteredArticles = HELP_ARTICLES.filter(
    (a) =>
      a.title.toLowerCase().includes(helpSearch.toLowerCase()) ||
      a.body.toLowerCase().includes(helpSearch.toLowerCase()) ||
      a.category.toLowerCase().includes(helpSearch.toLowerCase())
  );

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      {/* Strictly 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="text-lg font-bold tracking-tight text-[#0b1c36] whitespace-nowrap shrink-0 cursor-pointer"
          >
            VyapaarMitra AI
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => navigate('features')}
              className={`hover:text-[#0b1c36] transition-colors whitespace-nowrap shrink-0 ${page === 'features' ? 'text-[#0b1c36] underline underline-offset-8 decoration-[#0891b2]' : ''}`}
            >
              {strings.nav.features}
            </button>
            <button
              type="button"
              onClick={() => navigate('industries')}
              className={`hover:text-[#0b1c36] transition-colors whitespace-nowrap shrink-0 ${page === 'industries' ? 'text-[#0b1c36] underline underline-offset-8 decoration-[#0891b2]' : ''}`}
            >
              {strings.nav.industries}
            </button>
            <button
              type="button"
              onClick={() => navigate('pricing')}
              className={`hover:text-[#0b1c36] transition-colors whitespace-nowrap shrink-0 ${page === 'pricing' ? 'text-[#0b1c36] underline underline-offset-8 decoration-[#0891b2]' : ''}`}
            >
              {strings.nav.pricing}
            </button>
            <button
              type="button"
              onClick={() => navigate('demo')}
              className={`hover:text-[#0b1c36] transition-colors whitespace-nowrap shrink-0 ${page === 'demo' ? 'text-[#0b1c36] underline underline-offset-8 decoration-[#0891b2]' : ''}`}
            >
              {strings.nav.demo}
            </button>
            <button
              type="button"
              onClick={() => navigate('resources')}
              className={`hover:text-[#0b1c36] transition-colors whitespace-nowrap shrink-0 ${page === 'resources' ? 'text-[#0b1c36] underline underline-offset-8 decoration-[#0891b2]' : ''}`}
            >
              {strings.nav.resources}
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => (isAuthenticated ? onEnterWorkspace() : navigate('auth'))}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0b1c36] rounded-lg hover:bg-[#13294b] transition-colors whitespace-nowrap shrink-0"
            >
              {isAuthenticated ? 'Open Workspace' : strings.nav.getStarted}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 text-slate-700"
              aria-label="Toggle navigation"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-6 py-4 flex flex-col gap-3 text-sm font-medium">
            {(['features', 'industries', 'pricing', 'demo', 'book-demo', 'resources', 'about', 'legal'] as PublicPage[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => navigate(p)}
                className="text-left py-1.5 text-slate-700 hover:text-[#0b1c36] capitalize"
              >
                {p.replace('-', ' ')}
              </button>
            ))}
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* ==================== HOME ==================== */}
        {page === 'home' && (
          <>
            {/* Hero Section */}
            <section className="max-w-7xl mx-auto px-6 pt-12 pb-16 lg:pt-20 lg:pb-20">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-center">
                  <p className="text-xs font-medium text-[#0891b2] mb-4">
                    Built for Indian Small Businesses · English · हिन्दी · తెలుగు
                  </p>
                  <h1 className="text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.08] font-bold tracking-tight text-[#0b1c36] mb-5">
                    {strings.brandTagline}
                  </h1>
                  <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-8">
                    One calm workspace to manage customers, appointments, orders, inventory, and smart WhatsApp follow-ups — powered by Gemini AI in English, Hindi, and Telugu.
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => (isAuthenticated ? onEnterWorkspace() : navigate('auth'))}
                      className="inline-flex items-center gap-2 px-6 py-3 bg-[#0b1c36] text-white text-sm font-semibold rounded-lg hover:bg-[#13294b] transition-colors whitespace-nowrap"
                    >
                      {isAuthenticated ? 'Go to Dashboard' : strings.nav.getStarted}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('book-demo')}
                      className="px-5 py-3 text-sm font-medium text-[#0b1c36] border border-slate-300 rounded-lg hover:border-[#0b1c36] transition-colors whitespace-nowrap"
                    >
                      Book a Live Demo
                    </button>
                  </div>
                  <div className="mt-8 flex items-center gap-2 text-xs text-slate-500">
                    <span>Interface language:</span>
                    {(['en', 'hi', 'te'] as AppLanguage[]).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setUiLanguage(lang)}
                        className={`px-2 py-1 rounded transition-colors ${
                          uiLanguage === lang ? 'bg-slate-100 text-[#0b1c36] font-semibold' : 'hover:text-[#0b1c36]'
                        }`}
                      >
                        {lang === 'en' ? 'English' : lang === 'hi' ? 'हिन्दी' : 'తెలుగు'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="relative h-72 sm:h-96 lg:h-full min-h-[340px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                    <SafeImage
                      src={HERO_IMG}
                      alt="Modern Indian boutique and salon reception workspace"
                      fallbackTitle="VyapaarMitra AI Workspace"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>

              {/* Full-width 4-column capability strip below split */}
              <div className="mt-14 pt-10 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
                <div>
                  <p className="text-sm font-semibold text-[#0b1c36] mb-1">01. Multi-Industry Modules</p>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Tailor CRM, bookings, orders, and stock alerts to salons, boutiques, retail stores, or coaching centres.
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#0b1c36] mb-1">02. Decoupled Languages</p>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Operate the interface in English while generating customer drafts in Hindi or Telugu independently.
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#0b1c36] mb-1">03. Human-Approved AI</p>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Assistant actions always propose drafts first and wait for your confirmation before modifying records.
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#0b1c36] mb-1">04. Tenant Data Isolation</p>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Each business workspace is segregated with strict Firestore access rules and customer consent flags.
                  </p>
                </div>
              </div>
            </section>

            {/* Industry Showcase */}
            <section className="bg-slate-50 border-y border-slate-200 py-16">
              <div className="max-w-7xl mx-auto px-6">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-bold text-[#0b1c36] tracking-tight mb-2">
                      Designed for independent Indian businesses
                    </h2>
                    <p className="text-sm text-slate-600 max-w-xl">
                      No bloated ERP menus. Enable only the workflows your staff use each morning.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('industries')}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0891b2] hover:text-[#0b1c36] whitespace-nowrap"
                  >
                    Explore all industries <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {[
                    {
                      img: SALON_IMG,
                      title: 'Salons & Beauty Studios',
                      meta: 'Bookings · Repeat Reminders · Stock',
                      desc: 'Track client hair and skincare history, confirm daily slots, and re-engage inactive clients every 30–45 days.',
                    },
                    {
                      img: BOUTIQUE_IMG,
                      title: 'Boutiques & Ethnic Wear',
                      meta: 'Orders · Fittings · Festival Offers',
                      desc: 'Manage custom blouse and saree orders, trial schedules, silk inventory levels, and multilingual launch messages.',
                    },
                    {
                      img: RETAIL_IMG,
                      title: 'Retail & Specialty Stores',
                      meta: 'SKU Inventory · Orders · Loyalty',
                      desc: 'Prevent stockouts with reorder alerts, log UPI/cash sales, and invite repeat shoppers back for monthly refills.',
                    },
                  ].map((item) => (
                    <article
                      key={item.title}
                      className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
                    >
                      <div className="aspect-[4/3] overflow-hidden bg-slate-100">
                        <SafeImage
                          src={item.img}
                          alt={item.title}
                          fallbackTitle={item.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-6 flex-1 flex flex-col">
                        <p className="text-xs text-slate-500 mb-2">{item.meta}</p>
                        <h3 className="text-lg font-semibold text-[#0b1c36] mb-2">{item.title}</h3>
                        <p className="text-sm text-slate-600 leading-relaxed flex-1">{item.desc}</p>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </section>

            {/* Asymmetric Capabilities Bento */}
            <section className="max-w-7xl mx-auto px-6 py-16">
              <div className="max-w-2xl mb-10">
                <h2 className="text-2xl sm:text-3xl font-bold text-[#0b1c36] tracking-tight mb-2">
                  Practical daily operations, assisted by Gemini
                </h2>
                <p className="text-sm text-slate-600">
                  Every metric comes directly from your authorized workspace database. No fabricated numbers or hidden automations.
                </p>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 border border-slate-200 rounded-xl p-8 bg-[#0b1c36] text-white flex flex-col justify-between">
                  <div>
                    <p className="text-xs text-cyan-300 mb-3">Multilingual Assistant · Function Calling</p>
                    <h3 className="text-2xl font-semibold mb-3">
                      Ask your business data in English, Hindi, or Telugu
                    </h3>
                    <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
                      Retrieve low-stock SKUs, today’s pending bookings, or inactive customer lists directly from Firestore. When you request a follow-up, appointment, or campaign draft, the assistant prepares a confirmation card for you to approve before anything is saved.
                    </p>
                  </div>
                  <div className="mt-8 pt-6 border-t border-white/15 flex flex-wrap gap-6 text-xs text-slate-300">
                    <span>Zero fabricated metrics</span>
                    <span aria-hidden="true">·</span>
                    <span>Owner confirmation required</span>
                    <span aria-hidden="true">·</span>
                    <span>Server-side API protection</span>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl p-8 flex flex-col justify-between">
                  <div>
                    <p className="text-xs text-slate-500 mb-3">Transparent Subscriptions</p>
                    <h3 className="text-xl font-semibold text-[#0b1c36] mb-3">
                      Simple INR plans built for small teams
                    </h3>
                    <ul className="space-y-2.5 text-sm text-slate-700">
                      {PLANS.map((p) => (
                        <li key={p.id} className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0">
                          <span>{p.name}</span>
                          <span className="font-mono tabular-nums font-medium text-[#0b1c36]">
                            {p.priceMonthlyInr === 0 ? '₹0' : `${formatInr(p.priceMonthlyInr)}/mo`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('pricing')}
                    className="mt-6 w-full py-2.5 border border-[#0b1c36] text-[#0b1c36] text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors"
                  >
                    Compare plans & limits
                  </button>
                </div>
              </div>
            </section>
          </>
        )}

        {/* ==================== FEATURES ==================== */}
        {page === 'features' && (
          <section className="max-w-7xl mx-auto px-6 py-16">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-medium text-[#0891b2] mb-2">Platform Capabilities</p>
              <h1 className="text-3xl sm:text-4xl font-bold text-[#0b1c36] tracking-tight mb-3">
                Every core workflow in one calm workspace
              </h1>
              <p className="text-base text-slate-600">
                Enable or hide modules according to your business category in Settings.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[
                { icon: Users, title: 'Customer CRM & Consent', desc: 'Store contact details, visit counts, INR spend, interaction notes, segments (new, regular, inactive, enquiry), and explicit WhatsApp/marketing opt-in flags.' },
                { icon: Calendar, title: 'Appointments & Schedule', desc: 'Create pending, confirmed, completed, and cancelled bookings with daily and weekly views and terminal state safeguards.' },
                { icon: ShoppingBag, title: 'Order Management', desc: 'Track customer orders, item summaries, INR totals, UPI/cash/card methods, and fulfillment progress.' },
                { icon: Package, title: 'Inventory & Reorder Alerts', desc: 'Maintain SKU quantities, unit pricing, and reorder thresholds with clear low-stock alerts before you run out.' },
                { icon: MessageSquare, title: 'Human-Reviewed Follow-ups', desc: 'Generate personalised English, Hindi, or Telugu WhatsApp drafts via Gemini. Review, edit, approve, and open directly in WhatsApp.' },
                { icon: Globe, title: 'Decoupled Multilingual AI', desc: 'Run the platform UI in English, Hindi, or Telugu while letting the AI assistant and campaign writer respond in a different language.' },
                { icon: ShieldCheck, title: 'Multi-Tenant Security', desc: 'Role-based workspace membership (owner, manager, staff), verified Firestore rules, and platform-admin isolation.' },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div key={feat.title} className="border border-slate-200 rounded-xl p-6">
                    <Icon className="w-5 h-5 text-[#0891b2] mb-4" />
                    <h3 className="text-base font-semibold text-[#0b1c36] mb-2">{feat.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* ==================== INDUSTRIES ==================== */}
        {page === 'industries' && (
          <section className="max-w-7xl mx-auto px-6 py-16">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-medium text-[#0891b2] mb-2">Industry Solutions</p>
              <h1 className="text-3xl sm:text-4xl font-bold text-[#0b1c36] tracking-tight mb-3">
                Configured for how Indian local businesses actually work
              </h1>
              <p className="text-base text-slate-600">
                Choose your category during onboarding and VyapaarMitra AI automatically activates the right modules.
              </p>
            </div>
            <div className="space-y-6">
              {[
                { name: 'Beauty Salons & Wellness Studios', modules: 'Customers · Appointments · Inventory · Follow-ups · Marketing · Analytics', detail: 'Track recurring treatments, bridal enquiries, retail haircare inventory, and 45-day retention nudges in English, Hindi, or Telugu.' },
                { name: 'Boutiques & Handloom Ethnic Stores', modules: 'Customers · Orders · Inventory · Appointments · Follow-ups · Marketing', detail: 'Manage blouse tailoring fittings, custom saree orders, low-stock handloom pieces, and seasonal festival launch campaigns.' },
                { name: 'Local Retail & Specialty Shops', modules: 'Customers · Orders · Inventory · Follow-ups · Analytics', detail: 'Keep fast SKU reorder tracking, log walk-in UPI/cash orders, and remind regular buyers for monthly refills.' },
                { name: 'Coaching Centres & Education', modules: 'Customers · Appointments · Orders · Follow-ups · Marketing · Analytics', detail: 'Organise student/parent enquiries, counselling sessions, fee/material orders, and batch reminder drafts.' },
                { name: 'Home & Local Services', modules: 'Customers · Appointments · Orders · Follow-ups · Analytics', detail: 'Schedule service visits, issue order summaries, track repeat customers, and collect quick check-ins.' },
              ].map((ind) => (
                <div key={ind.name} className="border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div>
                    <p className="text-xs text-slate-500 mb-1.5">{ind.modules}</p>
                    <h2 className="text-xl font-semibold text-[#0b1c36] mb-2">{ind.name}</h2>
                    <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">{ind.detail}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('demo')}
                    className="px-4 py-2.5 text-sm font-medium border border-slate-300 rounded-lg hover:border-[#0b1c36] text-[#0b1c36] whitespace-nowrap shrink-0"
                  >
                    Try Interactive Demo
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ==================== PRICING ==================== */}
        {page === 'pricing' && (
          <section className="max-w-7xl mx-auto px-6 py-16">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <div>
                <p className="text-xs font-medium text-[#0891b2] mb-2">Subscription Plans</p>
                <h1 className="text-3xl sm:text-4xl font-bold text-[#0b1c36] tracking-tight mb-2">
                  Affordable INR pricing that grows with your business
                </h1>
                <p className="text-sm text-slate-600">
                  Start free with a 14-day workspace trial. Annual billing saves two months.
                </p>
              </div>
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${billingCycle === 'monthly' ? 'bg-white text-[#0b1c36] shadow-sm' : 'text-slate-600'}`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('yearly')}
                  className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${billingCycle === 'yearly' ? 'bg-white text-[#0b1c36] shadow-sm' : 'text-slate-600'}`}
                >
                  Yearly (Save 17%)
                </button>
              </div>
            </div>

            <div className="mb-8">
              <StatusNotice
                type="info"
                message="Razorpay payment integration is prepared with server-side order creation, HMAC signature verification, and webhook endpoints. It operates in Test Mode until live merchant credentials are configured."
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-14">
              {PLANS.map((plan) => {
                const price = billingCycle === 'yearly' ? plan.priceYearlyInr : plan.priceMonthlyInr;
                return (
                  <div
                    key={plan.id}
                    className={`rounded-xl p-6 flex flex-col justify-between border ${
                      plan.recommended ? 'border-[#0891b2] bg-cyan-50/20' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div>
                      <p className="text-xs text-slate-500 mb-1">{plan.audience}</p>
                      <h2 className="text-xl font-bold text-[#0b1c36] mb-3">{plan.name}</h2>
                      <div className="mb-4">
                        <span className="text-3xl font-bold text-[#0b1c36] font-mono tabular-nums">
                          {formatInr(price)}
                        </span>
                        <span className="text-xs text-slate-500 ml-1">
                          / {billingCycle === 'yearly' ? 'year' : 'month'}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 mb-6">{plan.tagline}</p>
                      <ul className="space-y-2.5 text-sm text-slate-700 mb-8">
                        {plan.features.map((f) => (
                          <li key={f} className="flex items-start gap-2">
                            <Check className="w-4 h-4 text-[#0891b2] shrink-0 mt-0.5" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <button
                      type="button"
                      onClick={() => (isAuthenticated ? onEnterWorkspace() : navigate('auth'))}
                      className={`w-full py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        plan.recommended
                          ? 'bg-[#0b1c36] text-white hover:bg-[#13294b]'
                          : 'border border-slate-300 text-[#0b1c36] hover:border-[#0b1c36]'
                      }`}
                    >
                      {plan.id === 'free' ? 'Start Free' : 'Start Trial'}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Concrete limits matrix */}
            <div className="border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Quota / Entitlement</th>
                    {PLANS.map((p) => (
                      <th key={p.id} className="py-3 px-4 font-semibold text-right">
                        {p.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-3 px-4 text-slate-700">Customer records</td>
                    {PLANS.map((p) => (
                      <td key={p.id} className="py-3 px-4 text-right font-mono tabular-nums">{p.maxCustomers.toLocaleString('en-IN')}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-4 text-slate-700">AI requests / month</td>
                    {PLANS.map((p) => (
                      <td key={p.id} className="py-3 px-4 text-right font-mono tabular-nums">{p.maxAiRequests.toLocaleString('en-IN')}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 px-4 text-slate-700">Workspace team seats</td>
                    {PLANS.map((p) => (
                      <td key={p.id} className="py-3 px-4 text-right font-mono tabular-nums">{p.maxMembers}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ==================== INTERACTIVE DEMO ==================== */}
        {page === 'demo' && (
          <section className="max-w-7xl mx-auto px-6 py-16">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
              <div>
                <p className="text-xs font-medium text-[#0891b2] mb-2">Interactive Sandbox · Clearly Labeled Sample Data</p>
                <h1 className="text-3xl font-bold text-[#0b1c36] tracking-tight mb-2">
                  Preview VyapaarMitra AI across industries
                </h1>
                <p className="text-sm text-slate-600">
                  Switch industry categories and preview multilingual WhatsApp drafts. Sign in to save real business data.
                </p>
              </div>
              <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(['beauty', 'boutique', 'retail', 'education'] as const).map((ind) => (
                  <button
                    key={ind}
                    type="button"
                    onClick={() => setSandboxIndustry(ind)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      sandboxIndustry === ind ? 'bg-white text-[#0b1c36] shadow-sm' : 'text-slate-600 hover:text-[#0b1c36]'
                    }`}
                  >
                    {INDUSTRY_LABELS[ind].split('&')[0].trim()}
                  </button>
                ))}
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
              <div className="px-6 py-4 bg-[#0b1c36] text-white flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold">{activeSandbox.name}</p>
                  <p className="text-xs text-slate-300">{activeSandbox.city} · Demonstration preview only</p>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  {(['en', 'hi', 'te'] as AppLanguage[]).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setUiLanguage(lang)}
                      className={`px-2.5 py-1 rounded ${
                        uiLanguage === lang ? 'bg-[#0891b2] text-white font-semibold' : 'bg-white/10 text-slate-200 hover:bg-white/20'
                      }`}
                    >
                      {lang === 'en' ? 'English' : lang === 'hi' ? 'हिन्दी' : 'తెలుగు'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7">
                  <h3 className="text-sm font-semibold text-[#0b1c36] mb-3">Sample Customers</h3>
                  <div className="border border-slate-200 rounded-lg overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                        <tr>
                          <th className="py-2.5 px-3">Customer</th>
                          <th className="py-2.5 px-3">Segment</th>
                          <th className="py-2.5 px-3">Language</th>
                          <th className="py-2.5 px-3 text-right">Spend</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {activeSandbox.customers.map((c) => (
                          <tr key={c.name}>
                            <td className="py-2.5 px-3 font-medium text-slate-900">{c.name}</td>
                            <td className="py-2.5 px-3 text-slate-600">{c.segment}</td>
                            <td className="py-2.5 px-3 text-slate-600">{c.lang}</td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatInr(c.spend)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <h3 className="text-sm font-semibold text-[#0b1c36] mt-6 mb-3">Sample Schedule / Activity</h3>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                    {activeSandbox.schedule.map((s) => (
                      <div key={s.customer} className="px-4 py-3 flex items-center justify-between gap-4 text-sm">
                        <div>
                          <span className="font-mono tabular-nums text-slate-500 mr-3">{s.time}</span>
                          <span className="font-medium text-slate-900">{s.customer}</span>
                          <span className="text-slate-500"> · {s.item}</span>
                        </div>
                        <span className="text-xs text-slate-600">{s.status}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-5 flex flex-col justify-between border border-slate-200 rounded-lg p-5 bg-slate-50">
                  <div>
                    <p className="text-xs text-[#0891b2] font-medium mb-2">
                      Sample Follow-up Draft ({LANGUAGE_LABELS[uiLanguage]})
                    </p>
                    <p className="text-sm text-slate-800 leading-relaxed bg-white border border-slate-200 rounded-lg p-4">
                      {activeSandbox.followupSample[uiLanguage]}
                    </p>
                    <p className="text-xs text-slate-500 mt-3">
                      In the live workspace, Gemini generates fresh personalised drafts grounded in each customer’s actual consent and history.
                    </p>
                  </div>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => (isAuthenticated ? onEnterWorkspace() : navigate('auth'))}
                      className="px-4 py-2.5 bg-[#0b1c36] text-white text-sm font-medium rounded-lg hover:bg-[#13294b] transition-colors"
                    >
                      Create Your Workspace
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('book-demo')}
                      className="px-4 py-2.5 border border-slate-300 text-[#0b1c36] text-sm font-medium rounded-lg hover:bg-white transition-colors"
                    >
                      Book Guided Demo
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ==================== BOOK A DEMO ==================== */}
        {page === 'book-demo' && (
          <section className="max-w-3xl mx-auto px-6 py-16">
            <p className="text-xs font-medium text-[#0891b2] mb-2">Online Product Demonstration</p>
            <h1 className="text-3xl font-bold text-[#0b1c36] tracking-tight mb-2">Book a demo or contact sales</h1>
            <p className="text-sm text-slate-600 mb-8">
              Tell us about your business and preferred language (English, Hindi, or Telugu). Requests are stored securely in Firestore for owner review.
            </p>
            {leadStatus && (
              <div className="mb-6">
                <StatusNotice type={leadStatus.type} message={leadStatus.message} onDismiss={() => setLeadStatus(null)} />
              </div>
            )}
            <form onSubmit={(e) => handleLeadSubmit(e, 'demo')} className="border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-800 mb-1" htmlFor="lead-name">Full name</label>
                  <input id="lead-name" required value={leadName} onChange={(e) => setLeadName(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-[#0891b2]" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-800 mb-1" htmlFor="lead-biz">Business name</label>
                  <input id="lead-biz" value={leadBusiness} onChange={(e) => setLeadBusiness(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-[#0891b2]" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-800 mb-1" htmlFor="lead-email">Email</label>
                  <input id="lead-email" type="email" required value={leadEmail} onChange={(e) => setLeadEmail(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-[#0891b2]" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-800 mb-1" htmlFor="lead-phone">Phone / WhatsApp</label>
                  <input id="lead-phone" value={leadPhone} onChange={(e) => setLeadPhone(e.target.value)} placeholder="+91 ..." className="w-full border border-slate-200 rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-[#0891b2]" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-800 mb-1" htmlFor="lead-city">City</label>
                  <input id="lead-city" value={leadCity} onChange={(e) => setLeadCity(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-[#0891b2]" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-800 mb-1" htmlFor="lead-ind">Industry</label>
                  <select id="lead-ind" value={leadIndustry} onChange={(e) => setLeadIndustry(e.target.value as IndustryCategory)} className="w-full border border-slate-200 rounded-lg px-3.5 py-2 text-sm bg-white">
                    {(Object.keys(INDUSTRY_LABELS) as IndustryCategory[]).map((k) => (
                      <option key={k} value={k}>{INDUSTRY_LABELS[k]}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-800 mb-1" htmlFor="lead-lang">Preferred demo language</label>
                <select id="lead-lang" value={leadLang} onChange={(e) => setLeadLang(e.target.value as AppLanguage)} className="w-full border border-slate-200 rounded-lg px-3.5 py-2 text-sm bg-white">
                  {(Object.keys(LANGUAGE_LABELS) as AppLanguage[]).map((k) => (
                    <option key={k} value={k}>{LANGUAGE_LABELS[k]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-800 mb-1" htmlFor="lead-msg">What would you like to see?</label>
                <textarea id="lead-msg" rows={3} maxLength={1000} value={leadMessage} onChange={(e) => setLeadMessage(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-[#0891b2]" />
              </div>
              <div className="flex flex-wrap gap-3 pt-2">
                <button type="submit" disabled={leadSubmitting} className="px-6 py-2.5 bg-[#0b1c36] text-white text-sm font-semibold rounded-lg hover:bg-[#13294b] transition-colors disabled:opacity-60">
                  {leadSubmitting ? 'Submitting...' : 'Submit Demo Request'}
                </button>
                <button type="button" disabled={leadSubmitting} onClick={(e) => handleLeadSubmit(e as unknown as React.FormEvent, 'contact')} className="px-5 py-2.5 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors">
                  Send as General Enquiry
                </button>
              </div>
            </form>
          </section>
        )}

        {/* ==================== RESOURCES ==================== */}
        {page === 'resources' && (
          <section className="max-w-4xl mx-auto px-6 py-16">
            <p className="text-xs font-medium text-[#0891b2] mb-2">Resources & Help Centre</p>
            <h1 className="text-3xl font-bold text-[#0b1c36] tracking-tight mb-6">Setup guides and answers</h1>
            <div className="relative mb-8">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={helpSearch}
                onChange={(e) => setHelpSearch(e.target.value)}
                placeholder="Search help articles..."
                className="w-full border border-slate-200 rounded-lg pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#0891b2]"
              />
            </div>
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
              {filteredArticles.length === 0 ? (
                <div className="p-8 text-sm text-slate-500">No help articles matched your search.</div>
              ) : (
                filteredArticles.map((art) => (
                  <article key={art.title} className="p-6">
                    <p className="text-xs text-slate-500 mb-1">{art.category}</p>
                    <h2 className="text-base font-semibold text-[#0b1c36] mb-1.5">{art.title}</h2>
                    <p className="text-sm text-slate-600 leading-relaxed">{art.body}</p>
                  </article>
                ))
              )}
            </div>
          </section>
        )}

        {/* ==================== ABOUT ==================== */}
        {page === 'about' && (
          <section className="max-w-4xl mx-auto px-6 py-16 space-y-6">
            <p className="text-xs font-medium text-[#0891b2]">About VyapaarMitra AI</p>
            <h1 className="text-3xl font-bold text-[#0b1c36] tracking-tight">
              Built for the everyday realities of Indian small businesses
            </h1>
            <p className="text-base text-slate-600 leading-relaxed">
              Independent salons, boutiques, retail stores, coaching centres, and service operators often juggle notebooks, spreadsheets, and scattered WhatsApp chats. VyapaarMitra AI brings customer records, appointments, orders, inventory alerts, and multilingual AI follow-ups into one straightforward operating workspace.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4">
              <div className="border border-slate-200 rounded-xl p-6">
                <h2 className="text-base font-semibold text-[#0b1c36] mb-2">Multilingual by design</h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Decoupled interface and AI response languages allow owners and staff to work comfortably across English, Hindi, and Telugu, with architecture ready for more Indian languages.
                </p>
              </div>
              <div className="border border-slate-200 rounded-xl p-6">
                <h2 className="text-base font-semibold text-[#0b1c36] mb-2">Honest automation</h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  AI outputs never invent business records and never send customer messages behind your back. Every proposed action requires owner review and confirmation.
                </p>
              </div>
            </div>
          </section>
        )}

        {/* ==================== LEGAL ==================== */}
        {page === 'legal' && (
          <section className="max-w-4xl mx-auto px-6 py-16 space-y-8">
            <div>
              <p className="text-xs font-medium text-[#0891b2] mb-2">Contact & Legal</p>
              <h1 className="text-3xl font-bold text-[#0b1c36] tracking-tight">Privacy, Terms & Data Protection</h1>
            </div>
            <div className="space-y-6 text-sm text-slate-600 leading-relaxed border border-slate-200 rounded-xl p-6 sm:p-8">
              <div>
                <h2 className="text-base font-semibold text-[#0b1c36] mb-2">Tenant Data Isolation & Privacy</h2>
                <p>Business data is stored in isolated Cloud Firestore collections scoped strictly by business workspace ID and verified member roles. Customer records are never shared across businesses.</p>
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#0b1c36] mb-2">Customer Consent & DPDP Principles</h2>
                <p>Businesses are responsible for recording customer WhatsApp and marketing consent before outreach. Owners can edit consent flags or permanently delete any customer record upon request.</p>
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#0b1c36] mb-2">AI Processing Notice</h2>
                <p>AI requests are routed securely through server-side Gemini API endpoints with stateless processing (`store: false`) so API credentials never reach the browser.</p>
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#0b1c36] mb-2">Subscriptions & Test Mode</h2>
                <p>Pricing is displayed in INR. Razorpay payment integration runs in sandbox Test Mode until live merchant keys and verification webhooks are configured by the platform operator.</p>
              </div>
            </div>
          </section>
        )}

        {/* ==================== AUTH ==================== */}
        {page === 'auth' && (
          <section className="max-w-md mx-auto px-6 py-20">
            <div className="border border-slate-200 rounded-xl p-8 bg-white">
              <p className="text-xs font-medium text-[#0891b2] mb-2">Sign in / Register</p>
              <h1 className="text-2xl font-bold text-[#0b1c36] tracking-tight mb-2">
                Access your VyapaarMitra AI workspace
              </h1>
              <p className="text-sm text-slate-600 mb-6 leading-relaxed">
                Sign in securely with Google Authentication. New users are guided through a quick business onboarding wizard.
              </p>
              {authError && (
                <div className="mb-4">
                  <StatusNotice type="error" message={authError} />
                </div>
              )}
              <button
                type="button"
                disabled={signingIn}
                onClick={onSignIn}
                className="w-full flex items-center justify-center gap-3 px-4 py-3 bg-[#0b1c36] text-white text-sm font-semibold rounded-lg hover:bg-[#13294b] transition-colors disabled:opacity-60"
              >
                {signingIn ? 'Signing in...' : 'Continue with Google'}
              </button>
              <p className="mt-4 text-xs text-slate-500 leading-relaxed">
                Only Google Sign-In is enabled on this Firebase project. To add email/password authentication later, enable it under Firebase Console → Authentication → Sign-in method.
              </p>
            </div>
          </section>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="text-sm font-bold text-[#0b1c36]">VyapaarMitra AI</p>
            <p className="text-xs text-slate-500 mt-1">{strings.brandTagline}</p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600">
            <button type="button" onClick={() => navigate('features')} className="hover:text-[#0b1c36]">Features</button>
            <button type="button" onClick={() => navigate('pricing')} className="hover:text-[#0b1c36]">Pricing</button>
            <button type="button" onClick={() => navigate('book-demo')} className="hover:text-[#0b1c36]">Book Demo</button>
            <button type="button" onClick={() => navigate('about')} className="hover:text-[#0b1c36]">About</button>
            <button type="button" onClick={() => navigate('legal')} className="hover:text-[#0b1c36]">Legal & Privacy</button>
          </div>
        </div>
      </footer>
    </div>
  );
}
