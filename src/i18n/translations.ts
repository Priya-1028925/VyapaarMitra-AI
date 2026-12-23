import type { AppLanguage } from '../types/domain.ts';

export interface TranslationBundle {
  brandTagline: string;
  nav: {
    features: string;
    industries: string;
    pricing: string;
    demo: string;
    resources: string;
    signIn: string;
    getStarted: string;
  };
  appNav: {
    dashboard: string;
    customers: string;
    appointments: string;
    orders: string;
    inventory: string;
    followups: string;
    aiAssistant: string;
    marketing: string;
    analytics: string;
    billing: string;
    settings: string;
    admin: string;
    signOut: string;
  };
  labels: {
    uiLanguage: string;
    aiLanguage: string;
    searchPlaceholder: string;
    addCustomer: string;
    newAppointment: string;
    newOrder: string;
    addInventory: string;
    newFollowup: string;
    generateDraft: string;
    save: string;
    cancel: string;
    delete: string;
    edit: string;
    confirm: string;
    loading: string;
    noRecords: string;
    loadSampleData: string;
    sampleBadge: string;
    testModeNotice: string;
  };
  kpi: {
    totalCustomers: string;
    newEnquiries: string;
    todayAppointments: string;
    pendingFollowups: string;
    ordersRevenue: string;
    lowStock: string;
    repeatRate: string;
  };
}

export const TRANSLATIONS: Record<AppLanguage, TranslationBundle> = {
  en: {
    brandTagline: 'Your Business. One Intelligent Assistant.',
    nav: {
      features: 'Features',
      industries: 'Industries',
      pricing: 'Pricing',
      demo: 'Demo',
      resources: 'Resources',
      signIn: 'Sign In',
      getStarted: 'Start Free',
    },
    appNav: {
      dashboard: 'Dashboard',
      customers: 'Customers',
      appointments: 'Appointments',
      orders: 'Orders',
      inventory: 'Inventory',
      followups: 'Follow-ups',
      aiAssistant: 'AI Assistant',
      marketing: 'Marketing',
      analytics: 'Analytics',
      billing: 'Billing',
      settings: 'Settings',
      admin: 'Platform Admin',
      signOut: 'Sign Out',
    },
    labels: {
      uiLanguage: 'Interface Language',
      aiLanguage: 'AI Reply Language',
      searchPlaceholder: 'Search records...',
      addCustomer: 'Add Customer',
      newAppointment: 'New Appointment',
      newOrder: 'New Order',
      addInventory: 'Add Item',
      newFollowup: 'New Follow-up',
      generateDraft: 'Generate Draft',
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      edit: 'Edit',
      confirm: 'Confirm',
      loading: 'Loading...',
      noRecords: 'No records yet.',
      loadSampleData: 'Load Sample Data',
      sampleBadge: 'Sample',
      testModeNotice: 'Razorpay Test Mode — Live merchant credentials not configured yet.',
    },
    kpi: {
      totalCustomers: 'Total Customers',
      newEnquiries: 'New Enquiries',
      todayAppointments: "Today's Appointments",
      pendingFollowups: 'Pending Follow-ups',
      ordersRevenue: 'Order Revenue',
      lowStock: 'Low Stock Alerts',
      repeatRate: 'Repeat Customers',
    },
  },
  hi: {
    brandTagline: 'आपका व्यवसाय। एक समझदार सहायक।',
    nav: {
      features: 'सुविधाएँ',
      industries: 'उद्योग',
      pricing: 'प्लान',
      demo: 'डेमो',
      resources: 'सहायता',
      signIn: 'लॉगिन',
      getStarted: 'मुफ़्त शुरू करें',
    },
    appNav: {
      dashboard: 'डैशबोर्ड',
      customers: 'ग्राहक CRM',
      appointments: 'अपॉइंटमेंट',
      orders: 'ऑर्डर',
      inventory: 'इन्वेंटरी',
      followups: 'फ़ॉलो-अप',
      aiAssistant: 'AI सहायक',
      marketing: 'मार्केटिंग',
      analytics: 'विश्लेषण',
      billing: 'बिलिंग',
      settings: 'सेटिंग्स',
      admin: 'प्लेटफ़ॉर्म एडमिन',
      signOut: 'लॉग आउट',
    },
    labels: {
      uiLanguage: 'इंटरफ़ेस भाषा',
      aiLanguage: 'AI उत्तर भाषा',
      searchPlaceholder: 'रिकॉर्ड खोजें...',
      addCustomer: 'ग्राहक जोड़ें',
      newAppointment: 'नया अपॉइंटमेंट',
      newOrder: 'नया ऑर्डर',
      addInventory: 'स्टॉक जोड़ें',
      newFollowup: 'नया फ़ॉलो-अप',
      generateDraft: 'ड्राफ़्ट बनाएँ',
      save: 'सेव करें',
      cancel: 'रद्द करें',
      delete: 'हटाएँ',
      edit: 'संपादित करें',
      confirm: 'पुष्टि करें',
      loading: 'लोड हो रहा है...',
      noRecords: 'अभी कोई रिकॉर्ड नहीं है।',
      loadSampleData: 'सैंपल डेटा लोड करें',
      sampleBadge: 'सैंपल',
      testModeNotice: 'Razorpay टेस्ट मोड — लाइव मर्चेंट क्रेडेंशियल अभी सेट नहीं हैं।',
    },
    kpi: {
      totalCustomers: 'कुल ग्राहक',
      newEnquiries: 'नई पूछताछ',
      todayAppointments: 'आज के अपॉइंटमेंट',
      pendingFollowups: 'बाक़ी फ़ॉलो-अप',
      ordersRevenue: 'ऑर्डर आय',
      lowStock: 'कम स्टॉक अलर्ट',
      repeatRate: 'दोबारा आने वाले ग्राहक',
    },
  },
  te: {
    brandTagline: 'మీ వ్యాపారం. ఒక తెలివైన సహాయకుడు.',
    nav: {
      features: 'ఫీచర్లు',
      industries: 'రంగాలు',
      pricing: 'ధరలు',
      demo: 'డెమో',
      resources: 'సహాయం',
      signIn: 'సైన్ ఇన్',
      getStarted: 'ఉచితంగా ప్రారంభించండి',
    },
    appNav: {
      dashboard: 'డ్యాష్‌బోర్డ్',
      customers: 'కస్టమర్లు',
      appointments: 'అపాయింట్‌మెంట్లు',
      orders: 'ఆర్డర్లు',
      inventory: 'ఇన్వెంటరీ',
      followups: 'ఫాలో-అప్‌లు',
      aiAssistant: 'AI సహాయకుడు',
      marketing: 'మార్కెటింగ్',
      analytics: 'విశ్లేషణలు',
      billing: 'బిల్లింగ్',
      settings: 'సెట్టింగ్‌లు',
      admin: 'ప్లాట్‌ఫారమ్ అడ్మిన్',
      signOut: 'సైన్ అవుట్',
    },
    labels: {
      uiLanguage: 'ఇంటర్‌ఫేస్ భాష',
      aiLanguage: 'AI సమాధాన భాష',
      searchPlaceholder: 'రికార్డులు వెతకండి...',
      addCustomer: 'కస్టమర్‌ను జోడించండి',
      newAppointment: 'కొత్త అపాయింట్‌మెంట్',
      newOrder: 'కొత్త ఆర్డర్',
      addInventory: 'వస్తువును జోడించండి',
      newFollowup: 'కొత్త ఫాలో-అప్',
      generateDraft: 'డ్రాఫ్ట్ రూపొందించండి',
      save: 'సేవ్ చేయండి',
      cancel: 'రద్దు చేయండి',
      delete: 'తొలగించండి',
      edit: 'సవరించండి',
      confirm: 'నిర్ధారించండి',
      loading: 'లోడ్ అవుతోంది...',
      noRecords: 'ఇంకా రికార్డులు లేవు.',
      loadSampleData: 'నమూనా డేటా లోడ్ చేయండి',
      sampleBadge: 'నమూనా',
      testModeNotice: 'Razorpay టెస్ట్ మోడ్ — లైవ్ మర్చంట్ కీలు ఇంకా సెట్ చేయలేదు.',
    },
    kpi: {
      totalCustomers: 'మొత్తం కస్టమర్లు',
      newEnquiries: 'కొత్త విచారణలు',
      todayAppointments: 'నేటి అపాయింట్‌మెంట్లు',
      pendingFollowups: 'పెండింగ్ ఫాలో-అప్‌లు',
      ordersRevenue: 'ఆర్డర్ ఆదాయం',
      lowStock: 'తక్కువ స్టాక్ అలర్ట్‌లు',
      repeatRate: 'మళ్లీ వచ్చే కస్టమర్లు',
    },
  },
};

export function t(lang: AppLanguage): TranslationBundle {
  return TRANSLATIONS[lang] ?? TRANSLATIONS.en;
}
