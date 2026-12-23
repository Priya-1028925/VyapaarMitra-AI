import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import type {
  AppLanguage,
  Appointment,
  BillingRecord,
  Business,
  BusinessMember,
  CampaignRecord,
  Customer,
  DemoRequestRecord,
  FollowupRecord,
  IndustryCategory,
  InventoryItem,
  MemberRole,
  ModuleId,
  OrderRecord,
  PlanId,
  SubscriptionStatus,
  UserProfile,
} from '../types/domain.ts';
import { INDUSTRY_DEFAULT_MODULES } from '../types/domain.ts';

function clip(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

// ---------- User Profile ----------
export async function upsertUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
}): Promise<UserProfile> {
  const path = `users/${params.uid}`;
  try {
    const ref = doc(db, 'users', params.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      return data;
    }
    const profile = {
      uid: params.uid,
      email: clip(params.email, 200),
      displayName: clip(params.displayName || 'Business Owner', 120),
      ...(params.photoURL ? { photoURL: clip(params.photoURL, 500) } : {}),
      uiLanguage: 'en' as AppLanguage,
      aiLanguage: 'en' as AppLanguage,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profile);
    return { ...profile, uiLanguage: 'en', aiLanguage: 'en' };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: Partial<Pick<UserProfile, 'displayName' | 'uiLanguage' | 'aiLanguage' | 'defaultBusinessId'>>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------- Businesses ----------
export async function fetchMyBusinesses(uid: string): Promise<Business[]> {
  const path = 'businesses';
  try {
    const q = query(collection(db, 'businesses'), where('ownerId', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Business, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createBusinessWorkspace(params: {
  ownerId: string;
  ownerEmail: string;
  ownerName: string;
  name: string;
  category: IndustryCategory;
  city: string;
  phone?: string;
  uiLanguage: AppLanguage;
  aiLanguage: AppLanguage;
}): Promise<Business> {
  const path = 'businesses';
  try {
    const bizRef = doc(collection(db, 'businesses'));
    const trialEnds = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const modules = INDUSTRY_DEFAULT_MODULES[params.category];
    const payload = {
      ownerId: params.ownerId,
      name: clip(params.name, 120),
      category: params.category,
      city: clip(params.city, 80),
      ...(params.phone ? { phone: clip(params.phone, 24) } : {}),
      uiLanguage: params.uiLanguage,
      aiLanguage: params.aiLanguage,
      enabledModules: modules,
      planId: 'free' as PlanId,
      subscriptionStatus: 'trialing' as SubscriptionStatus,
      trialEndsAt: trialEnds,
      usageAiCount: 0,
      usageCustomerCount: 0,
      sampleDataLoaded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(bizRef, payload);

    const memberRef = doc(db, 'businesses', bizRef.id, 'members', params.ownerId);
    await setDoc(memberRef, {
      uid: params.ownerId,
      email: clip(params.ownerEmail, 200),
      displayName: clip(params.ownerName || 'Owner', 120),
      role: 'owner' as MemberRole,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await updateUserPreferences(params.ownerId, {
      defaultBusinessId: bizRef.id,
      uiLanguage: params.uiLanguage,
      aiLanguage: params.aiLanguage,
    });

    return {
      id: bizRef.id,
      ...payload,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateBusinessSettings(
  businessId: string,
  updates: Partial<{
    name: string;
    category: IndustryCategory;
    city: string;
    phone: string;
    gstNumber: string;
    uiLanguage: AppLanguage;
    aiLanguage: AppLanguage;
    enabledModules: ModuleId[];
    sampleDataLoaded: boolean;
  }>
): Promise<void> {
  const path = `businesses/${businessId}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.name !== undefined) clean.name = clip(updates.name, 120);
    if (updates.category !== undefined) clean.category = updates.category;
    if (updates.city !== undefined) clean.city = clip(updates.city, 80);
    if (updates.phone !== undefined) clean.phone = clip(updates.phone, 24);
    if (updates.gstNumber !== undefined) clean.gstNumber = clip(updates.gstNumber, 20);
    if (updates.uiLanguage !== undefined) clean.uiLanguage = updates.uiLanguage;
    if (updates.aiLanguage !== undefined) clean.aiLanguage = updates.aiLanguage;
    if (updates.enabledModules !== undefined) clean.enabledModules = updates.enabledModules.slice(0, 8);
    if (updates.sampleDataLoaded !== undefined) clean.sampleDataLoaded = updates.sampleDataLoaded;
    await updateDoc(doc(db, 'businesses', businessId), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function incrementBusinessAiUsage(businessId: string): Promise<void> {
  const path = `businesses/${businessId}`;
  try {
    await updateDoc(doc(db, 'businesses', businessId), {
      usageAiCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateBusinessSubscription(
  businessId: string,
  planId: PlanId,
  subscriptionStatus: SubscriptionStatus,
  trialEndsAt?: string
): Promise<void> {
  const path = `businesses/${businessId}`;
  try {
    await updateDoc(doc(db, 'businesses', businessId), {
      planId,
      subscriptionStatus,
      ...(trialEndsAt ? { trialEndsAt: clip(trialEndsAt, 40) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------- Members ----------
export async function listMembers(businessId: string): Promise<BusinessMember[]> {
  const path = `businesses/${businessId}/members`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(30)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BusinessMember, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// ---------- Customers ----------
export async function listCustomers(businessId: string): Promise<Customer[]> {
  const path = `businesses/${businessId}/customers`;
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('createdAt', 'desc'), limit(150)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Customer, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createCustomer(
  businessId: string,
  uid: string,
  input: Omit<Customer, 'id' | 'businessId' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<Customer> {
  const path = `businesses/${businessId}/customers`;
  try {
    const payload = {
      businessId,
      name: clip(input.name, 120),
      phone: clip(input.phone, 24),
      ...(input.email ? { email: clip(input.email, 200) } : {}),
      segment: input.segment,
      preferredLanguage: input.preferredLanguage,
      consentWhatsapp: Boolean(input.consentWhatsapp),
      consentMarketing: Boolean(input.consentMarketing),
      ...(input.notes ? { notes: clip(input.notes, 1000) } : {}),
      ...(input.lastInteraction ? { lastInteraction: clip(input.lastInteraction, 500) } : {}),
      totalVisits: Math.max(0, Number(input.totalVisits) || 0),
      totalSpent: Math.max(0, Number(input.totalSpent) || 0),
      isDemo: Boolean(input.isDemo),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const ref = await addDoc(collection(db, path), payload);
    await updateDoc(doc(db, 'businesses', businessId), {
      usageCustomerCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    return { id: ref.id, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateCustomer(
  businessId: string,
  customerId: string,
  updates: Partial<Omit<Customer, 'id' | 'businessId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'isDemo'>>
): Promise<void> {
  const path = `businesses/${businessId}/customers/${customerId}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.name !== undefined) clean.name = clip(updates.name, 120);
    if (updates.phone !== undefined) clean.phone = clip(updates.phone, 24);
    if (updates.email !== undefined) clean.email = clip(updates.email, 200);
    if (updates.segment !== undefined) clean.segment = updates.segment;
    if (updates.preferredLanguage !== undefined) clean.preferredLanguage = updates.preferredLanguage;
    if (updates.consentWhatsapp !== undefined) clean.consentWhatsapp = Boolean(updates.consentWhatsapp);
    if (updates.consentMarketing !== undefined) clean.consentMarketing = Boolean(updates.consentMarketing);
    if (updates.notes !== undefined) clean.notes = clip(updates.notes, 1000);
    if (updates.lastInteraction !== undefined) clean.lastInteraction = clip(updates.lastInteraction, 500);
    if (updates.totalVisits !== undefined) clean.totalVisits = Math.max(0, Number(updates.totalVisits) || 0);
    if (updates.totalSpent !== undefined) clean.totalSpent = Math.max(0, Number(updates.totalSpent) || 0);
    await updateDoc(doc(db, 'businesses', businessId, 'customers', customerId), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCustomer(businessId: string, customerId: string): Promise<void> {
  const path = `businesses/${businessId}/customers/${customerId}`;
  try {
    await deleteDoc(doc(db, 'businesses', businessId, 'customers', customerId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- Appointments ----------
export async function listAppointments(businessId: string): Promise<Appointment[]> {
  const path = `businesses/${businessId}/appointments`;
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('scheduledDate', 'desc'), limit(150)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Appointment, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createAppointment(
  businessId: string,
  uid: string,
  input: Omit<Appointment, 'id' | 'businessId' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<Appointment> {
  const path = `businesses/${businessId}/appointments`;
  try {
    const payload = {
      businessId,
      ...(input.customerId ? { customerId: clip(input.customerId, 128) } : {}),
      customerName: clip(input.customerName, 120),
      serviceName: clip(input.serviceName, 120),
      ...(input.staffName ? { staffName: clip(input.staffName, 100) } : {}),
      scheduledDate: input.scheduledDate,
      scheduledTime: input.scheduledTime,
      durationMinutes: Math.min(720, Math.max(5, Number(input.durationMinutes) || 45)),
      amount: Math.max(0, Number(input.amount) || 0),
      status: input.status,
      ...(input.notes ? { notes: clip(input.notes, 500) } : {}),
      isDemo: Boolean(input.isDemo),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const ref = await addDoc(collection(db, path), payload);
    return { id: ref.id, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateAppointment(
  businessId: string,
  appointmentId: string,
  updates: Partial<Pick<Appointment, 'status' | 'scheduledDate' | 'scheduledTime' | 'serviceName' | 'amount' | 'staffName' | 'notes'>>
): Promise<void> {
  const path = `businesses/${businessId}/appointments/${appointmentId}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.status !== undefined) clean.status = updates.status;
    if (updates.scheduledDate !== undefined) clean.scheduledDate = updates.scheduledDate;
    if (updates.scheduledTime !== undefined) clean.scheduledTime = updates.scheduledTime;
    if (updates.serviceName !== undefined) clean.serviceName = clip(updates.serviceName, 120);
    if (updates.amount !== undefined) clean.amount = Math.max(0, Number(updates.amount) || 0);
    if (updates.staffName !== undefined) clean.staffName = clip(updates.staffName, 100);
    if (updates.notes !== undefined) clean.notes = clip(updates.notes, 500);
    await updateDoc(doc(db, 'businesses', businessId, 'appointments', appointmentId), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteAppointment(businessId: string, appointmentId: string): Promise<void> {
  const path = `businesses/${businessId}/appointments/${appointmentId}`;
  try {
    await deleteDoc(doc(db, 'businesses', businessId, 'appointments', appointmentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- Orders ----------
export async function listOrders(businessId: string): Promise<OrderRecord[]> {
  const path = `businesses/${businessId}/orders`;
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('createdAt', 'desc'), limit(150)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createOrder(
  businessId: string,
  uid: string,
  input: Omit<OrderRecord, 'id' | 'businessId' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<OrderRecord> {
  const path = `businesses/${businessId}/orders`;
  try {
    const payload = {
      businessId,
      ...(input.customerId ? { customerId: clip(input.customerId, 128) } : {}),
      customerName: clip(input.customerName, 120),
      itemsSummary: clip(input.itemsSummary, 500),
      itemCount: Math.max(1, Number(input.itemCount) || 1),
      totalAmount: Math.max(0, Number(input.totalAmount) || 0),
      paymentMethod: input.paymentMethod,
      status: input.status,
      ...(input.notes ? { notes: clip(input.notes, 500) } : {}),
      isDemo: Boolean(input.isDemo),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const ref = await addDoc(collection(db, path), payload);
    return { id: ref.id, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateOrderStatus(
  businessId: string,
  orderId: string,
  status: OrderRecord['status']
): Promise<void> {
  const path = `businesses/${businessId}/orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'businesses', businessId, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteOrder(businessId: string, orderId: string): Promise<void> {
  const path = `businesses/${businessId}/orders/${orderId}`;
  try {
    await deleteDoc(doc(db, 'businesses', businessId, 'orders', orderId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- Inventory ----------
export async function listInventory(businessId: string): Promise<InventoryItem[]> {
  const path = `businesses/${businessId}/inventory`;
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('name', 'asc'), limit(150)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InventoryItem, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createInventoryItem(
  businessId: string,
  uid: string,
  input: Omit<InventoryItem, 'id' | 'businessId' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<InventoryItem> {
  const path = `businesses/${businessId}/inventory`;
  try {
    const payload = {
      businessId,
      sku: clip(input.sku, 40),
      name: clip(input.name, 120),
      category: clip(input.category, 60),
      quantity: Math.max(0, Number(input.quantity) || 0),
      reorderLevel: Math.max(0, Number(input.reorderLevel) || 0),
      unitPrice: Math.max(0, Number(input.unitPrice) || 0),
      unit: clip(input.unit || 'pcs', 20),
      isDemo: Boolean(input.isDemo),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const ref = await addDoc(collection(db, path), payload);
    return { id: ref.id, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateInventoryItem(
  businessId: string,
  itemId: string,
  updates: Partial<Pick<InventoryItem, 'sku' | 'name' | 'category' | 'quantity' | 'reorderLevel' | 'unitPrice' | 'unit'>>
): Promise<void> {
  const path = `businesses/${businessId}/inventory/${itemId}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.sku !== undefined) clean.sku = clip(updates.sku, 40);
    if (updates.name !== undefined) clean.name = clip(updates.name, 120);
    if (updates.category !== undefined) clean.category = clip(updates.category, 60);
    if (updates.quantity !== undefined) clean.quantity = Math.max(0, Number(updates.quantity) || 0);
    if (updates.reorderLevel !== undefined) clean.reorderLevel = Math.max(0, Number(updates.reorderLevel) || 0);
    if (updates.unitPrice !== undefined) clean.unitPrice = Math.max(0, Number(updates.unitPrice) || 0);
    if (updates.unit !== undefined) clean.unit = clip(updates.unit, 20);
    await updateDoc(doc(db, 'businesses', businessId, 'inventory', itemId), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteInventoryItem(businessId: string, itemId: string): Promise<void> {
  const path = `businesses/${businessId}/inventory/${itemId}`;
  try {
    await deleteDoc(doc(db, 'businesses', businessId, 'inventory', itemId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- Follow-ups ----------
export async function listFollowups(businessId: string): Promise<FollowupRecord[]> {
  const path = `businesses/${businessId}/followups`;
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('dueDate', 'desc'), limit(150)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FollowupRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createFollowup(
  businessId: string,
  uid: string,
  input: Omit<FollowupRecord, 'id' | 'businessId' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<FollowupRecord> {
  const path = `businesses/${businessId}/followups`;
  try {
    const payload = {
      businessId,
      ...(input.customerId ? { customerId: clip(input.customerId, 128) } : {}),
      customerName: clip(input.customerName, 120),
      ...(input.customerPhone ? { customerPhone: clip(input.customerPhone, 24) } : {}),
      reason: clip(input.reason, 200),
      draftMessage: clip(input.draftMessage, 2000),
      language: input.language,
      channel: input.channel,
      dueDate: input.dueDate,
      status: input.status,
      isDemo: Boolean(input.isDemo),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const ref = await addDoc(collection(db, path), payload);
    return { id: ref.id, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateFollowup(
  businessId: string,
  followupId: string,
  updates: Partial<Pick<FollowupRecord, 'draftMessage' | 'status' | 'dueDate' | 'reason' | 'language' | 'channel'>>
): Promise<void> {
  const path = `businesses/${businessId}/followups/${followupId}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.draftMessage !== undefined) clean.draftMessage = clip(updates.draftMessage, 2000);
    if (updates.status !== undefined) clean.status = updates.status;
    if (updates.dueDate !== undefined) clean.dueDate = updates.dueDate;
    if (updates.reason !== undefined) clean.reason = clip(updates.reason, 200);
    if (updates.language !== undefined) clean.language = updates.language;
    if (updates.channel !== undefined) clean.channel = updates.channel;
    await updateDoc(doc(db, 'businesses', businessId, 'followups', followupId), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteFollowup(businessId: string, followupId: string): Promise<void> {
  const path = `businesses/${businessId}/followups/${followupId}`;
  try {
    await deleteDoc(doc(db, 'businesses', businessId, 'followups', followupId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- Campaigns ----------
export async function listCampaigns(businessId: string): Promise<CampaignRecord[]> {
  const path = `businesses/${businessId}/campaigns`;
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('createdAt', 'desc'), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CampaignRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createCampaign(
  businessId: string,
  uid: string,
  input: Omit<CampaignRecord, 'id' | 'businessId' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<CampaignRecord> {
  const path = `businesses/${businessId}/campaigns`;
  try {
    const payload = {
      businessId,
      title: clip(input.title, 120),
      campaignType: input.campaignType,
      language: input.language,
      content: clip(input.content, 3000),
      audience: clip(input.audience, 80),
      status: input.status,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const ref = await addDoc(collection(db, path), payload);
    return { id: ref.id, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteCampaign(businessId: string, campaignId: string): Promise<void> {
  const path = `businesses/${businessId}/campaigns/${campaignId}`;
  try {
    await deleteDoc(doc(db, 'businesses', businessId, 'campaigns', campaignId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- Billing ----------
export async function listBillingRecords(businessId: string): Promise<BillingRecord[]> {
  const path = `businesses/${businessId}/billing`;
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('createdAt', 'desc'), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BillingRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createTestBillingRecord(
  businessId: string,
  uid: string,
  input: {
    planId: PlanId;
    amountInr: number;
    status: BillingRecord['status'];
    razorpayOrderId?: string;
    description: string;
  }
): Promise<BillingRecord> {
  const path = `businesses/${businessId}/billing`;
  try {
    const payload = {
      businessId,
      planId: input.planId,
      amountInr: Math.max(0, Number(input.amountInr) || 0),
      currency: 'INR' as const,
      status: input.status,
      mode: 'test' as const,
      ...(input.razorpayOrderId ? { razorpayOrderId: clip(input.razorpayOrderId, 100) } : {}),
      description: clip(input.description, 200),
      createdBy: uid,
      createdAt: serverTimestamp(),
    };
    const ref = await addDoc(collection(db, path), payload);
    return { id: ref.id, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// ---------- Public Demo Requests & Platform Admin ----------
export async function submitDemoRequest(input: {
  name: string;
  businessName?: string;
  phone?: string;
  email: string;
  city?: string;
  industry: IndustryCategory;
  preferredLanguage: AppLanguage;
  message?: string;
  requestType: 'demo' | 'contact' | 'support';
}): Promise<void> {
  const path = 'demoRequests';
  try {
    await addDoc(collection(db, 'demoRequests'), {
      name: clip(input.name, 120),
      ...(input.businessName ? { businessName: clip(input.businessName, 120) } : {}),
      ...(input.phone ? { phone: clip(input.phone, 24) } : {}),
      email: clip(input.email, 200),
      ...(input.city ? { city: clip(input.city, 80) } : {}),
      industry: input.industry,
      preferredLanguage: input.preferredLanguage,
      ...(input.message ? { message: clip(input.message, 1000) } : {}),
      requestType: input.requestType,
      status: 'new',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function adminListAllBusinesses(): Promise<Business[]> {
  const path = 'businesses';
  try {
    const snap = await getDocs(query(collection(db, 'businesses'), orderBy('createdAt', 'desc'), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Business, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function adminListDemoRequests(): Promise<DemoRequestRecord[]> {
  const path = 'demoRequests';
  try {
    const snap = await getDocs(query(collection(db, 'demoRequests'), orderBy('createdAt', 'desc'), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DemoRequestRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function adminUpdateDemoRequestStatus(
  requestId: string,
  status: DemoRequestRecord['status']
): Promise<void> {
  const path = `demoRequests/${requestId}`;
  try {
    await updateDoc(doc(db, 'demoRequests', requestId), { status });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminListUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(100)));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// ---------- Guarded One-Time Sample Data Seeding (<= 10 docs) ----------
export async function seedSampleBusinessData(
  businessId: string,
  uid: string,
  category: IndustryCategory
): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const path = `businesses/${businessId}`;
  try {
    const batch = writeBatch(db);
    const customers =
      category === 'beauty'
        ? [
            { name: 'Ananya Reddy', phone: '+91 98490 11223', segment: 'regular', lang: 'te', visits: 6, spent: 11200, last: 'Keratin spa treatment' },
            { name: 'Priya Sharma', phone: '+91 98201 44556', segment: 'inactive', lang: 'hi', visits: 2, spent: 3400, last: 'Haircut & styling (45 days ago)' },
            { name: 'Meera Nair', phone: '+91 97410 77889', segment: 'enquiry', lang: 'en', visits: 0, spent: 0, last: 'Asked about bridal package' },
          ]
        : category === 'boutique'
        ? [
            { name: 'Lakshmi Devi', phone: '+91 98481 22334', segment: 'regular', lang: 'te', visits: 5, spent: 28500, last: 'Pochampally silk saree fitting' },
            { name: 'Kavita Verma', phone: '+91 98112 33445', segment: 'inactive', lang: 'hi', visits: 1, spent: 5600, last: 'Festive kurta set (60 days ago)' },
            { name: 'Sneha Kulkarni', phone: '+91 98801 55667', segment: 'new', lang: 'en', visits: 1, spent: 4200, last: 'Blouse alteration order' },
          ]
        : [
            { name: 'Suresh Rao', phone: '+91 98492 66778', segment: 'regular', lang: 'te', visits: 8, spent: 16400, last: 'Monthly essentials order' },
            { name: 'Rohit Gupta', phone: '+91 98109 88990', segment: 'enquiry', lang: 'hi', visits: 0, spent: 0, last: 'Bulk order quote inquiry' },
            { name: 'Divya Menon', phone: '+91 99001 12345', segment: 'inactive', lang: 'en', visits: 2, spent: 3800, last: 'Skin care hamper (50 days ago)' },
          ];

    for (const c of customers) {
      const ref = doc(collection(db, 'businesses', businessId, 'customers'));
      batch.set(ref, {
        businessId,
        name: c.name,
        phone: c.phone,
        segment: c.segment,
        preferredLanguage: c.lang,
        consentWhatsapp: true,
        consentMarketing: c.segment !== 'enquiry',
        lastInteraction: c.last,
        totalVisits: c.visits,
        totalSpent: c.spent,
        isDemo: true,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const appts = [
      { customerName: customers[0].name, serviceName: category === 'boutique' ? 'Trial & Fitting' : category === 'education' ? 'Batch Counselling' : 'Signature Session', scheduledDate: today, scheduledTime: '11:30', durationMinutes: 60, amount: 1800, status: 'confirmed' },
      { customerName: customers[2].name, serviceName: category === 'boutique' ? 'Bridal Consultation' : 'Intro Consultation', scheduledDate: tomorrow, scheduledTime: '15:00', durationMinutes: 45, amount: 950, status: 'pending' },
    ];
    for (const a of appts) {
      const ref = doc(collection(db, 'businesses', businessId, 'appointments'));
      batch.set(ref, {
        businessId,
        ...a,
        isDemo: true,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const invRef = doc(collection(db, 'businesses', businessId, 'inventory'));
    batch.set(invRef, {
      businessId,
      sku: category === 'boutique' ? 'SILK-104' : 'SKU-101',
      name: category === 'boutique' ? 'Kanchipuram Blend Saree' : category === 'beauty' ? 'Botanical Hair Serum' : 'Signature Starter Pack',
      category: 'Featured',
      quantity: 3,
      reorderLevel: 5,
      unitPrice: category === 'boutique' ? 4500 : 850,
      unit: 'pcs',
      isDemo: true,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const ordRef = doc(collection(db, 'businesses', businessId, 'orders'));
    batch.set(ordRef, {
      businessId,
      customerName: customers[0].name,
      itemsSummary: category === 'boutique' ? 'Custom saree + embroidery' : 'Standard order bundle',
      itemCount: 2,
      totalAmount: category === 'boutique' ? 6200 : 2100,
      paymentMethod: 'upi',
      status: 'paid',
      isDemo: true,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const fupRef = doc(collection(db, 'businesses', businessId, 'followups'));
    batch.set(fupRef, {
      businessId,
      customerName: customers[1].name,
      customerPhone: customers[1].phone,
      reason: 'Inactive customer check-in',
      draftMessage: `Namaste ${customers[1].name}, we noticed it has been a while since your last visit. Reply anytime if we can reserve a convenient slot for you this week.`,
      language: 'en',
      channel: 'whatsapp',
      dueDate: today,
      status: 'pending',
      isDemo: true,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'businesses', businessId), {
      sampleDataLoaded: true,
      usageCustomerCount: increment(customers.length),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
