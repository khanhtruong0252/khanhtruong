export interface User {
  uid: string;
  name: string;
  email: string;
  role: 'admin' | 'staff';
  createdAt: string;
}

export interface CustomerAddress {
  address: string;
  isDefault: boolean;
}

export interface InteractionLog {
  type: 'Order' | 'Payment' | 'Note' | 'System';
  content: string;
  date: string;
  staffId: string;
}

export interface Customer {
  id?: string;
  phone: string;
  name: string;
  zaloName?: string;
  type: 'Wholesale' | 'Livestream' | 'Retail';
  tags: string[];
  source: string;
  addresses: CustomerAddress[];
  notes?: string;
  
  // Financial Summary (Denormalized for performance)
  totalRevenue: number;
  totalOrders: number;
  totalPaid: number;
  outstandingDebt: number;
  lastOrderDate?: string;
  
  interactionLog: InteractionLog[];
  
  createdBy: string;
  createdAt: string;
}

export interface LivestreamSession {
  id?: string;
  title: string;
  date: string;
  status: 'Upcoming' | 'Live' | 'Ended';
  totalRevenue: number;
  totalOrders: number;
  notes?: string;
  createdAt: string;
}

export interface Product {
  id?: string;
  sku: string;
  name: string;
  category: string;
  price: number;
  costPrice: number;
  stock: number;
  minStock: number;
  unit: string;
  image?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StockMovement {
  id?: string;
  productId: string;
  type: 'In' | 'Out' | 'Adjustment';
  quantity: number;
  reason: string;
  staffId: string;
  createdAt: string;
}

export interface ShippingInfo {
  carrier: string;
  trackingNumber: string;
  shippingFee: number;
  codAmount: number;
  status: 'Pending' | 'Picked' | 'In Transit' | 'Delivered' | 'Returned' | 'Cancelled';
  estimatedDelivery?: string;
  actualDelivery?: string;
  notes?: string;
}

export interface OrderItem {
  productId?: string;
  name: string;
  quantity: number;
  price: number;
}

export interface Order {
  id?: string;
  orderCode: string;
  customerPhone: string;
  items: OrderItem[];
  totalAmount: number;
  depositAmount: number;
  paymentStatus: 'Pending' | 'Partial' | 'Paid';
  orderStatus: 'New' | 'Processing' | 'Shipped' | 'Completed' | 'Cancelled';
  shipping?: ShippingInfo;
  notes?: string;
  staffId: string;
  createdAt: string;
}

export interface Payment {
  id: string;
  orderCode: string;
  amount: number;
  method: 'Cash' | 'Bank Transfer';
  transactionId?: string;
  staffId: string;
  createdAt: string;
}

export interface BankTransaction {
  id: string;
  date: string;
  amount: number;
  description: string;
  senderName?: string;
  senderAccount?: string;
  isMatched: boolean;
  matchedOrderCode?: string;
  createdAt: string;
}
