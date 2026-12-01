export type UserRole = 'admin' | 'staff' | 'viewer';

export type TransactionType = 'IN' | 'OUT';

export type StockStatus = 'AMAN' | 'MENIPIS' | 'HABIS';

export type ItemCondition = 'Baik' | 'Rusak Ringan' | 'Rusak Berat' | 'Rusak' | string;

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface Item {
  id: string;
  item_code: string;
  name: string;
  unit: string;
  initial_stock: number;
  minimum_stock: number;
  condition: ItemCondition;
  funding_source: string;
  description: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ItemWithStock extends Item {
  total_in: number;
  total_out: number;
  current_stock: number;
  stock_status: StockStatus;
}

export interface Transaction {
  id: string;
  item_id: string;
  type: TransactionType;
  quantity: number;
  transaction_date: string;
  funding_source: string | null;
  purpose: string | null;
  notes: string | null;
  created_at: string;
  created_by: string | null;
}

export interface TransactionWithItem extends Transaction {
  item?: {
    id: string;
    item_code: string;
    name: string;
    unit: string;
    condition: string;
    funding_source: string;
    is_active: boolean;
  } | null;
}

export interface NotificationRecord {
  id: string;
  item_id: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
  item?: {
    id: string;
    item_code: string;
    name: string;
    unit: string;
    condition: string;
  } | null;
}

export interface ItemFormInput {
  item_code: string;
  name: string;
  unit: string;
  initial_stock: number;
  minimum_stock: number;
  condition: string;
  funding_source: string;
  description: string;
}

export interface TransactionFormInput {
  item_id: string;
  type: TransactionType;
  quantity: number;
  transaction_date: string;
  funding_source?: string;
  purpose?: string;
  notes?: string;
}

export interface RecordTransactionResponse {
  transaction_id: string;
  item_id: string;
  type: TransactionType;
  quantity: number;
  transaction_date: string;
  previous_stock: number;
  current_stock: number;
  created_at: string;
}

export interface DashboardStats {
  totalItemTypes: number;
  totalStockUnits: number;
  monthlyIncoming: number;
  monthlyOutgoing: number;
  lowStockCount: number;
  damagedCount: number;
}

export interface MonthlyChartPoint {
  month: string;
  label: string;
  masuk: number;
  keluar: number;
  pergerakanBersih: number;
  kumulatifStok: number;
}

export interface ConditionSummaryPoint {
  name: string;
  value: number;
  color: string;
}

export interface ExcelImportRowPreview {
  rowNumber: number;
  no: string | number;
  name: string;
  item_code: string;
  unit: string;
  initial_stock: number;
  masuk: number;
  keluar: number;
  sisa: number;
  computed_sisa: number;
  condition: string;
  funding_source: string;
  description: string;
  errors: string[];
  warnings: string[];
  isValid: boolean;
}
