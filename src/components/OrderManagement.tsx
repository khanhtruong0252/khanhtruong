import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, query, getDocs, addDoc, updateDoc, doc, where, orderBy, limit, setDoc, getDoc } from 'firebase/firestore';
import { Search, Plus, ShoppingBag, Phone, Calendar, DollarSign, ChevronRight, Filter, MoreVertical, Package, CheckCircle2, Clock, Truck, XCircle, User, AlertCircle, Trash2, MapPin, CreditCard } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Customer, Product } from '../types';

export const OrderManagement = () => {
  const [orders, setOrders] = useState<any[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [detectedCustomer, setDetectedCustomer] = useState<Customer | null>(null);
  const [isSearchingCustomer, setIsSearchingCustomer] = useState(false);
  
  const [formData, setFormData] = useState({
    customerPhone: '',
    items: [{ productId: '', name: '', quantity: 1, price: 0 }],
    notes: '',
    depositAmount: 0,
    shipping: {
      carrier: 'GHTK',
      trackingNumber: '',
      shippingFee: 30000,
      codAmount: 0,
      status: 'Pending' as const,
    }
  });

  useEffect(() => {
    fetchOrders();
    fetchProducts();
  }, []);

  // Smart Customer Detection
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (formData.customerPhone.length >= 10) {
        setIsSearchingCustomer(true);
        try {
          const q = query(collection(db, 'customers'), where('phone', '==', formData.customerPhone), limit(1));
          const snap = await getDocs(q);
          if (!snap.empty) {
            setDetectedCustomer(snap.docs[0].data() as Customer);
          } else {
            setDetectedCustomer(null);
          }
        } catch (error) {
          console.error("Error searching customer:", error);
        } finally {
          setIsSearchingCustomer(false);
        }
      } else {
        setDetectedCustomer(null);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [formData.customerPhone]);

  const fetchOrders = async () => {
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    setOrders(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
  };

  const fetchProducts = async () => {
    const q = query(collection(db, 'products'), orderBy('name'));
    const snap = await getDocs(q);
    setProducts(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product)));
  };

  const generateOrderCode = () => {
    const date = new Date();
    const prefix = "KH";
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `${prefix}${date.getFullYear()}${random}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const totalAmount = formData.items.reduce((sum, item) => sum + (item.quantity * item.price), 0);
    const orderCode = generateOrderCode();
    const now = new Date().toISOString();
    
    try {
      // 1. Create the order
      const orderData = {
        orderCode,
        customerPhone: formData.customerPhone,
        items: formData.items,
        totalAmount,
        depositAmount: formData.depositAmount,
        paymentStatus: formData.depositAmount >= totalAmount ? 'Paid' : formData.depositAmount > 0 ? 'Partial' : 'Pending',
        orderStatus: 'New',
        shipping: {
          ...formData.shipping,
          codAmount: totalAmount - formData.depositAmount,
        },
        notes: formData.notes,
        staffId: auth.currentUser?.uid,
        createdAt: now,
      };
      await addDoc(collection(db, 'orders'), orderData);

      // 2. Update stock for each product
      for (const item of formData.items) {
        if (item.productId) {
          const productRef = doc(db, 'products', item.productId);
          const productSnap = await getDoc(productRef);
          if (productSnap.exists()) {
            const currentStock = productSnap.data().stock || 0;
            await updateDoc(productRef, {
              stock: currentStock - item.quantity,
              updatedAt: now
            });
            
            // Add stock movement record
            await addDoc(collection(db, 'stockMovements'), {
              productId: item.productId,
              type: 'Out',
              quantity: item.quantity,
              reason: `Đơn hàng ${orderCode}`,
              staffId: auth.currentUser?.uid || 'system',
              createdAt: now,
            });
          }
        }
      }

      // 2. Update or Create Customer (Smart Detection & Auto-creation)
      const customerRef = doc(db, 'customers', formData.customerPhone);
      const interaction = {
        type: 'Order' as const,
        content: `Tạo đơn hàng mới ${orderCode} - Tổng: ${totalAmount.toLocaleString('vi-VN')}đ`,
        date: now,
        staffId: auth.currentUser?.uid || 'system'
      };

      if (detectedCustomer) {
        // Update existing customer stats
        await updateDoc(customerRef, {
          totalRevenue: (detectedCustomer.totalRevenue || 0) + totalAmount,
          totalOrders: (detectedCustomer.totalOrders || 0) + 1,
          totalPaid: (detectedCustomer.totalPaid || 0) + formData.depositAmount,
          outstandingDebt: (detectedCustomer.outstandingDebt || 0) + (totalAmount - formData.depositAmount),
          lastOrderDate: now,
          interactionLog: [...(detectedCustomer.interactionLog || []), interaction]
        });
      } else {
        // Auto-create new customer if not exists
        await setDoc(customerRef, {
          name: 'Khách mới',
          phone: formData.customerPhone,
          type: 'Retail',
          tags: ['New Customer'],
          source: 'Manual',
          addresses: [],
          notes: '',
          totalRevenue: totalAmount,
          totalOrders: 1,
          totalPaid: formData.depositAmount,
          outstandingDebt: totalAmount - formData.depositAmount,
          lastOrderDate: now,
          interactionLog: [interaction],
          createdAt: now,
          createdBy: auth.currentUser?.uid
        });
      }

      setIsModalOpen(false);
      setFormData({ 
        customerPhone: '', 
        items: [{ productId: '', name: '', quantity: 1, price: 0 }], 
        notes: '', 
        depositAmount: 0,
        shipping: { carrier: 'GHTK', trackingNumber: '', shippingFee: 30000, codAmount: 0, status: 'Pending' }
      });
      setDetectedCustomer(null);
      fetchOrders();
    } catch (error) {
      console.error("Error creating order:", error);
    }
  };

  const updateStatus = async (orderId: string, newStatus: string) => {
    await updateDoc(doc(db, 'orders', orderId), { orderStatus: newStatus });
    fetchOrders();
  };

  const statusColors: any = {
    'New': 'bg-blue-50 text-blue-600',
    'Processing': 'bg-amber-50 text-amber-600',
    'Shipped': 'bg-purple-50 text-purple-600',
    'Completed': 'bg-emerald-50 text-emerald-600',
    'Cancelled': 'bg-rose-50 text-rose-600',
  };

  const statusIcons: any = {
    'New': Package,
    'Processing': Clock,
    'Shipped': Truck,
    'Completed': CheckCircle2,
    'Cancelled': XCircle,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-96">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Tìm mã đơn hoặc số điện thoại..."
            className="w-full pl-12 pr-4 py-3 bg-white border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all shadow-sm"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="w-full sm:w-auto flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-2xl transition-all shadow-lg hover:shadow-xl active:scale-95"
        >
          <Plus className="w-5 h-5" />
          Tạo đơn hàng
        </button>
      </div>

      <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/50 border-b border-gray-100">
                <th className="px-6 py-5 text-xs font-bold text-gray-500 uppercase tracking-wider">Mã đơn</th>
                <th className="px-6 py-5 text-xs font-bold text-gray-500 uppercase tracking-wider">Khách hàng</th>
                <th className="px-6 py-5 text-xs font-bold text-gray-500 uppercase tracking-wider">Tổng tiền</th>
                <th className="px-6 py-5 text-xs font-bold text-gray-500 uppercase tracking-wider">Trạng thái</th>
                <th className="px-6 py-5 text-xs font-bold text-gray-500 uppercase tracking-wider">Thanh toán</th>
                <th className="px-6 py-5 text-xs font-bold text-gray-500 uppercase tracking-wider"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {orders.filter(o => o.orderCode.includes(searchTerm) || o.customerPhone.includes(searchTerm)).map((order) => {
                const StatusIcon = statusIcons[order.orderStatus];
                return (
                  <tr key={order.id} className="hover:bg-gray-50/50 transition-colors group">
                    <td className="px-6 py-5">
                      <span className="font-bold text-gray-900">{order.orderCode}</span>
                      <p className="text-xs text-gray-400 mt-1">{new Date(order.createdAt).toLocaleDateString('vi-VN')}</p>
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 text-gray-400" />
                        <span className="font-medium text-gray-700">{order.customerPhone}</span>
                      </div>
                    </td>
                    <td className="px-6 py-5 font-bold text-gray-900">
                      {order.totalAmount.toLocaleString('vi-VN')}đ
                    </td>
                    <td className="px-6 py-5">
                      <div className={cn("flex items-center gap-2 px-3 py-1.5 rounded-xl w-fit font-bold text-xs", statusColors[order.orderStatus])}>
                        <StatusIcon className="w-3.5 h-3.5" />
                        {order.orderStatus}
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <span className={cn(
                        "text-xs font-bold px-2 py-1 rounded-lg",
                        order.paymentStatus === 'Paid' ? "bg-emerald-50 text-emerald-600" : 
                        order.paymentStatus === 'Partial' ? "bg-amber-50 text-amber-600" : "bg-gray-100 text-gray-500"
                      )}>
                        {order.paymentStatus}
                      </span>
                    </td>
                    <td className="px-6 py-5 text-right">
                      <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <select
                          className="text-xs font-bold bg-white border border-gray-200 rounded-lg px-2 py-1 outline-none"
                          value={order.orderStatus}
                          onChange={(e) => updateStatus(order.id, e.target.value)}
                        >
                          {Object.keys(statusIcons).map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                        <button className="p-2 hover:bg-gray-200 rounded-lg transition-colors">
                          <MoreVertical className="w-4 h-4 text-gray-400" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Order Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl relative z-10 overflow-hidden"
            >
              <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                <h3 className="text-xl font-bold text-gray-900">Tạo đơn hàng mới</h3>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-gray-200 rounded-xl transition-colors">
                  <XCircle className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="p-8 space-y-6 max-h-[80vh] overflow-y-auto">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 ml-1">Số điện thoại khách hàng</label>
                    <div className="relative">
                      <input
                        required
                        type="tel"
                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                        value={formData.customerPhone}
                        onChange={(e) => setFormData({...formData, customerPhone: e.target.value})}
                      />
                      {isSearchingCustomer && (
                        <div className="absolute right-4 top-1/2 -translate-y-1/2">
                          <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Smart Detection Result */}
                  <AnimatePresence>
                    {formData.customerPhone.length >= 10 && (
                      <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className={cn(
                          "p-4 rounded-2xl border flex items-center justify-between",
                          detectedCustomer ? "bg-blue-50 border-blue-100" : "bg-amber-50 border-amber-100"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "w-10 h-10 rounded-xl flex items-center justify-center font-bold",
                            detectedCustomer ? "bg-blue-100 text-blue-600" : "bg-amber-100 text-amber-600"
                          )}>
                            {detectedCustomer ? <User className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-gray-900">
                              {detectedCustomer ? detectedCustomer.name : 'Khách hàng mới'}
                            </p>
                            <p className="text-xs text-gray-500">
                              {detectedCustomer ? `${detectedCustomer.type} • Dư nợ: ${detectedCustomer.outstandingDebt.toLocaleString('vi-VN')}đ` : 'Hệ thống sẽ tự động tạo hồ sơ khách hàng'}
                            </p>
                          </div>
                        </div>
                        {detectedCustomer?.tags.includes('VIP') && (
                          <span className="px-2 py-1 bg-amber-100 text-amber-600 text-[10px] font-bold rounded-lg uppercase tracking-wider">VIP</span>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-bold text-gray-700 ml-1">Sản phẩm</label>
                    <button
                      type="button"
                      onClick={() => setFormData({...formData, items: [...formData.items, { name: '', quantity: 1, price: 0 }]})}
                      className="text-xs font-bold text-blue-600 hover:underline"
                    >
                      + Thêm sản phẩm
                    </button>
                  </div>
                  {formData.items.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-3 items-end p-4 bg-gray-50 rounded-2xl border border-gray-100">
                      <div className="col-span-6 space-y-2">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Sản phẩm</label>
                        <select
                          className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-bold"
                          value={item.productId}
                          onChange={(e) => {
                            const prod = products.find(p => p.id === e.target.value);
                            const newItems = [...formData.items];
                            newItems[idx] = {
                              productId: e.target.value,
                              name: prod?.name || '',
                              quantity: item.quantity,
                              price: prod?.price || 0
                            };
                            setFormData({...formData, items: newItems});
                          }}
                        >
                          <option value="">Chọn sản phẩm...</option>
                          {products.map(p => (
                            <option key={p.id} value={p.id}>{p.name} ({p.stock} {p.unit})</option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-2 space-y-2">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">SL</label>
                        <input
                          type="number"
                          className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-bold text-center"
                          value={item.quantity}
                          onChange={(e) => {
                            const newItems = [...formData.items];
                            newItems[idx].quantity = parseInt(e.target.value);
                            setFormData({...formData, items: newItems});
                          }}
                        />
                      </div>
                      <div className="col-span-3 space-y-2">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Đơn giá</label>
                        <input
                          type="number"
                          className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none font-bold"
                          value={item.price}
                          onChange={(e) => {
                            const newItems = [...formData.items];
                            newItems[idx].price = parseInt(e.target.value);
                            setFormData({...formData, items: newItems});
                          }}
                        />
                      </div>
                      <div className="col-span-1">
                        <button
                          type="button"
                          onClick={() => {
                            const newItems = formData.items.filter((_, i) => i !== idx);
                            setFormData({...formData, items: newItems});
                          }}
                          className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-4">
                  <h4 className="text-sm font-black text-gray-900 uppercase tracking-widest flex items-center gap-2">
                    <Truck className="w-4 h-4 text-blue-500" />
                    Thông tin vận chuyển
                  </h4>
                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-gray-500 ml-1">Đơn vị vận chuyển</label>
                      <select
                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold"
                        value={formData.shipping.carrier}
                        onChange={(e) => setFormData({...formData, shipping: {...formData.shipping, carrier: e.target.value}})}
                      >
                        <option value="GHTK">Giao Hàng Tiết Kiệm</option>
                        <option value="GHN">Giao Hàng Nhanh</option>
                        <option value="ViettelPost">Viettel Post</option>
                        <option value="Ahamove">Ahamove</option>
                        <option value="GrabExpress">Grab Express</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-gray-500 ml-1">Phí ship dự kiến</label>
                      <input
                        type="number"
                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-bold"
                        value={formData.shipping.shippingFee}
                        onChange={(e) => setFormData({...formData, shipping: {...formData.shipping, shippingFee: parseInt(e.target.value)}})}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 ml-1 flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-emerald-500" />
                      Tiền cọc (nếu có)
                    </label>
                    <input
                      type="number"
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all font-bold"
                      value={formData.depositAmount}
                      onChange={(e) => setFormData({...formData, depositAmount: parseInt(e.target.value)})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 ml-1 flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-amber-500" />
                      Ghi chú đơn hàng
                    </label>
                    <input
                      type="text"
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all font-bold"
                      value={formData.notes}
                      onChange={(e) => setFormData({...formData, notes: e.target.value})}
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-100">
                  <div className="flex justify-between items-center mb-6">
                    <span className="text-gray-500 font-medium">Tổng cộng:</span>
                    <span className="text-2xl font-bold text-gray-900">
                      {formData.items.reduce((sum, item) => sum + (item.quantity * item.price), 0).toLocaleString('vi-VN')}đ
                    </span>
                  </div>
                  <button
                    type="submit"
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-2xl transition-all shadow-lg hover:shadow-xl active:scale-95"
                  >
                    Xác nhận tạo đơn
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}
