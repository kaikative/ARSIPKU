export type FamilyRole = "admin" | "member";
export type AssetType = "vehicle" | "property" | "electronics";
export type VehicleCategory = "motorcycle" | "car";
export type DocumentVisibility = "family_shared" | "owner_only" | "vault_only";
export type RenewalCycle = "none" | "annual" | "five_year" | "custom_months";

export interface FamilyMember {
  id: string;
  email: string | null;
  passwordHash: string | null;
  fullName: string;
  relationship: string;
  birthDate: string | null;
  role: FamilyRole;
  hasLogin: boolean;
  createdAt: string;
  updatedAt: string;
}

export type PublicFamilyMember = Omit<FamilyMember, "passwordHash">;

export interface Invite {
  id: string;
  email: string;
  fullName: string;
  relationship: string;
  role: FamilyRole;
  tokenHash: string;
  invitedBy: string | null;
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  iconKey: string;
  sortOrder: number;
  isDefault: boolean;
  createdAt: string;
}

export interface Asset {
  id: string;
  type: AssetType;
  vehicleCategory?: VehicleCategory | null;
  name: string;
  plateNumber: string | null;
  year: number | null;
  address: string | null;
  nopPbb: string | null;
  brandModel?: string | null;
  serialNumber?: string | null;
  purchaseDate?: string | null;
  warrantyExpiryDate?: string | null;
  maintenanceIntervalMonths?: number | null;
  nextMaintenanceDate?: string | null;
  photoStorageKey?: string | null;
  photoFileName?: string | null;
  photoMimeType?: string | null;
  notes: string;
  qrToken: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentRecord {
  id: string;
  title: string;
  documentNumber: string;
  categoryId: string;
  ownerId: string;
  assetId: string | null;
  physicalLocation: string;
  issueDate: string | null;
  expiryDate: string | null;
  renewalCycle: RenewalCycle;
  customRenewalMonths: number | null;
  reminderOffsets: number[];
  tags: string[];
  notes: string;
  visibility: DocumentVisibility;
  isVault: boolean;
  isEmergencyOffline: boolean;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentAttachment {
  id: string;
  documentId: string;
  storageKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  pageOrder: number;
  createdAt: string;
}

export interface VaultConfig {
  pinHash: string;
  updatedBy: string | null;
  updatedAt: string;
}

export interface ShareBundle {
  id: string;
  token: string;
  title: string;
  watermarkText: string;
  passwordHash: string | null;
  expiresAt: string;
  revokedAt: string | null;
  createdBy: string | null;
  createdAt: string;
  documentIds: string[];
}

export interface NotificationSettings {
  emailEnabled: boolean;
  emailRecipients: string[];
  telegramEnabled: boolean;
  telegramChatId: string;
  updatedAt: string;
}

export type VehicleServiceCategory =
  | "routine_service"
  | "oil_change"
  | "sparepart"
  | "tire_battery"
  | "repair";

export interface VehicleServiceItem {
  name: string;
  itemType: "oil" | "sparepart" | "labor" | "other";
  cost: number;
}

export interface VehicleServiceLog {
  id: string;
  assetId: string;
  serviceDate: string;
  odometerKm: number | null;
  workshopName: string;
  category: VehicleServiceCategory;
  items: VehicleServiceItem[];
  totalCost: number;
  notes: string;
  receiptStorageKey: string | null;
  receiptFileName: string | null;
  receiptMimeType: string | null;
  nextServiceDate: string | null;
  nextServiceKm: number | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FuelPricePreset {
  id: string;
  name: string;
  pricePerLiter: number;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface VehicleFuelLog {
  id: string;
  assetId: string;
  fuelDate: string;
  stationName: string;
  fuelType: string;
  totalCost: number;
  liters: number | null;
  pricePerLiter?: number | null;
  odometerKm: number | null;
  isFullTank: boolean;
  notes: string;
  receiptStorageKey: string | null;
  receiptFileName: string | null;
  receiptMimeType: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReminderLog {
  id: string;
  documentId: string;
  expiryDate: string;
  offsetDays: number;
  sentDate: string;
  channel: "email" | "telegram";
  createdAt: string;
}

export type ActivityAction =
  | "document.create"
  | "document.update"
  | "document.delete"
  | "document.merge_pdf"
  | "vault.setup"
  | "vault.unlock"
  | "vault.lock"
  | "bundle.create"
  | "bundle.revoke"
  | "asset.create"
  | "asset.delete"
  | "backup.export";

export interface ActivityLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  action: ActivityAction;
  targetType: string;
  targetId: string | null;
  targetLabel: string;
  detail: string;
  createdAt: string;
}

export interface PushSubscriptionRecord {
  id: string;
  memberId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent: string;
  createdAt: string;
  updatedAt: string;
}

export interface DatabaseState {
  familyMembers: FamilyMember[];
  invites: Invite[];
  categories: Category[];
  assets: Asset[];
  documents: DocumentRecord[];
  attachments: DocumentAttachment[];
  vaultConfig: VaultConfig | null;
  shareBundles: ShareBundle[];
  notificationSettings: NotificationSettings;
  reminderLogs: ReminderLog[];
  vehicleServiceLogs: VehicleServiceLog[];
  vehicleFuelLogs: VehicleFuelLog[];
  fuelPricePresets?: FuelPricePreset[];
  fuelStations?: string[];
  activityLogs: ActivityLogEntry[];
  pushSubscriptions: PushSubscriptionRecord[];
}
