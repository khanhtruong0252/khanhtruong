import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, getDocs, updateDoc, doc, orderBy, where, limit } from 'firebase/firestore';
import { Truck, Search, Filter, Package, CheckCircle2, Clock, AlertCircle, ExternalLink, MapPin, Phone, User, ChevronRight, Loader2, X, MoreVertical, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Order, ShippingInfo } from '../types';

export const ShippingManagement = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  useEffect(() => {
    fetchShippingOrders();
  }, []);

  const fetchShippingOrders = async () => {
    setIsLoading(true);
    try {
      // Fetch orders that are Shipped or Processing (likely to be shipped)
      const q = query(
        collection(db, 'orders'),
        where('orderStatus', 'in', ['Processing', 'Shipped', 'Completed']),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      const querySnapshot = await getDocs(q);
      const data = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order));
      setOrders(data);
    } catch (error) {
      console.error("Error fetching shipping orders:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const updateShippingStatus = async (orderId: string, newStatus: ShippingInfo['status']) => {
    try {
      const order = orders.find(o => o.id === orderId);
      if (!order) return;

      const shipping = {
        ...(order.shipping || { carrier: 'GHTK', trackingNumber: '', shippingFee: 0, codAmount: order.totalAmount - order.depositAmount }),
        status: newStatus,
        actualDelivery: newStatus === 'Delivered' ? new Date().toISOString() : order.shipping?.actualDelivery
      };

      await updateDoc(doc(db, 'orders', orderId), {
        shipping,
        orderStatus: newStatus === 'Delivered' ? 'Completed' : order.orderStatus
      });

      setOrders(prev => prev.map(o => o.id === orderId ? { ...o, shipping, orderStatus: newStatus === 'Delivered' ? 'Completed' : o.orderStatus } : o));
      if (selectedOrder?.id === orderId) {
        setSelectedOrder({ ...selectedOrder, shipping, orderStatus: newStatus === 'Delivered' ? 'Completed' : selectedOrder.orderStatus });
      }
    } catch (error) {
      console.error("Error updating shipping status:", error);
    }
  };

  const getStatusColor = (status: ShippingInfo['status'] | undefined) => {
    switch (status) {
      case 'Pending': return 'bg-amber-50 text-amber-600 border-amber-100';
      case 'Picked': return 'bg-blue-50 text-blue-600 border-blue-100';
      case 'In Transit': return 'bg-purple-50 text-purple-600 border-purple-100';
      case 'Delivered': return 'bg-emerald-50 text-emerald-600 border-emerald-100';
      case 'Returned': return 'bg-red-50 text-red-600 border-red-100';
      case 'Cancelled': return 'bg-gray-50 text-gray-600 border-gray-100';
      default: return 'bg-gray-50 text-gray-400 border-gray-100';
    }
  };

  const filteredOrders = orders.filter(o => 
    (o.orderCode.toLowerCase().includes(searchTerm.toLowerCase()) || o.customerPhone.includes(searchTerm)) &&
    (filterStatus === 'All' || o.shipping?.status === filterStatus)
  );

  const stats = {
    total: orders.length,
    inTransit: orders.filter(o => o.shipping?.status === 'In Transit').length,
    delivered: orders.filter(o => o.shipping?.status === 'Delivered').length,
    pending: orders.filter(o => !o.shipping || o.shipping.status === 'Pending').length,
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h3 className="text-3xl font-black text-gray-900 tracking-tight">Vận chuyển & Giao hàng</h3>
          <p className="text-gray-500 font-medium">Theo dõi trạng thái đơn hàng đang trên đường đến khách hàng.</p>
        </div>
        <button
          onClick={fetchShippingOrders}
          className="bg-white hover:bg-gray-50 text-gray-700 font-bold py-4 px-8 rounded-2xl transition-all shadow-sm border border-gray-100 flex items-center gap-2 active:scale-95"
        >
          <RefreshCw className={`w-5 h-5 ${isLoading ? 'animate-spin' : ''}`} />
          Làm mới dữ liệu
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Tổng đơn', value: stats.total, icon: Package, color: 'blue' },
          { label: 'Đang giao', value: stats.inTransit, icon: Truck, color: 'purple' },
          { label: 'Thành công', value: stats.delivered, icon: CheckCircle2, color: 'emerald' },
          { label: 'Chờ xử lý', value: stats.pending, icon: Clock, color: 'amber' },
        ].map((stat, idx) => (
          <div key={idx} className={`bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex items-center gap-4`}>
            <div className={`w-12 h-12 bg-${stat.color}-50 rounded-2xl flex items-center justify-center text-${stat.color}-600`}>
              <stat.icon className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">{stat.label}</p>
              <p className="text-2xl font-black text-gray-900">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Tìm theo mã đơn hoặc số điện thoại..."
            className="w-full pl-12 pr-4 py-4 bg-white border border-gray-100 rounded-2xl shadow-sm focus:ring-2 focus:ring-blue-500 transition-all font-medium"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="relative">
          <Filter className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
          <select
            className="w-full pl-12 pr-4 py-4 bg-white border border-gray-100 rounded-2xl shadow-sm focus:ring-2 focus:ring-blue-500 transition-all font-medium appearance-none"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="All">Tất cả trạng thái</option>
            <option value="Pending">Chờ lấy hàng</option>
            <option value="Picked">Đã lấy hàng</option>
            <option value="In Transit">Đang giao</option>
            <option value="Delivered">Thành công</option>
            <option value="Returned">Chuyển hoàn</option>
            <option value="Cancelled">Đã hủy</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-gray-50/50 border-b border-gray-100">
                <th className="px-8 py-6 text-xs font-black text-gray-400 uppercase tracking-widest">Đơn hàng</th>
                <th className="px-8 py-6 text-xs font-black text-gray-400 uppercase tracking-widest">Khách hàng</th>
                <th className="px-8 py-6 text-xs font-black text-gray-400 uppercase tracking-widest">Vận chuyển</th>
                <th className="px-8 py-6 text-xs font-black text-gray-400 uppercase tracking-widest">Trạng thái</th>
                <th className="px-8 py-6 text-xs font-black text-gray-400 uppercase tracking-widest text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-8 py-20 text-center">
                    <Loader2 className="w-12 h-12 animate-spin mx-auto text-blue-500 mb-4" />
                    <p className="text-gray-500 font-bold">Đang tải dữ liệu vận chuyển...</p>
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-8 py-20 text-center text-gray-400 font-medium">
                    Không tìm thấy đơn hàng nào.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-gray-50/50 transition-colors group cursor-pointer" onClick={() => { setSelectedOrder(order); setIsDetailOpen(true); }}>
                    <td className="px-8 py-6">
                      <p className="font-black text-gray-900 text-lg">{order.orderCode}</p>
                      <p className="text-xs text-gray-400 font-bold uppercase tracking-wider">{new Date(order.createdAt).toLocaleDateString('vi-VN')}</p>
                    </td>
                    <td className="px-8 py-6">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 font-black">
                          <User className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="font-bold text-gray-900">{order.customerPhone}</p>
                          <p className="text-xs text-gray-400 font-medium">SĐT khách hàng</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-8 py-6">
                      {order.shipping ? (
                        <div>
                          <p className="font-black text-gray-900">{order.shipping.carrier}</p>
                          <p className="text-xs text-blue-500 font-bold flex items-center gap-1">
                            {order.shipping.trackingNumber || 'Chưa có mã vận đơn'}
                            <ExternalLink className="w-3 h-3" />
                          </p>
                        </div>
                      ) : (
                        <p className="text-gray-400 font-bold italic">Chưa tạo vận đơn</p>
                      )}
                    </td>
                    <td className="px-8 py-6">
                      <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${getStatusColor(order.shipping?.status)}`}>
                        {order.shipping?.status || 'Chờ xử lý'}
                      </span>
                    </td>
                    <td className="px-8 py-6 text-right">
                      <button className="p-3 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all">
                        <ChevronRight className="w-6 h-6" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Slide-over */}
      <AnimatePresence>
        {isDetailOpen && selectedOrder && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-sm">
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col"
            >
              <div className="p-8 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                <div>
                  <h4 className="text-2xl font-black text-gray-900">Chi tiết vận chuyển</h4>
                  <p className="text-sm text-gray-500 font-bold">{selectedOrder.orderCode}</p>
                </div>
                <button onClick={() => setIsDetailOpen(false)} className="p-2 hover:bg-gray-200 rounded-full transition-all">
                  <X className="w-6 h-6 text-gray-400" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-8 space-y-8">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-6 bg-gray-50 rounded-3xl">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Đơn vị vận chuyển</p>
                    <p className="text-xl font-black text-gray-900">{selectedOrder.shipping?.carrier || 'GHTK'}</p>
                  </div>
                  <div className="p-6 bg-gray-50 rounded-3xl">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Mã vận đơn</p>
                    <p className="text-xl font-black text-blue-600">{selectedOrder.shipping?.trackingNumber || '---'}</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <h5 className="text-lg font-black text-gray-900 flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-blue-500" />
                    Cập nhật trạng thái
                  </h5>
                  <div className="grid grid-cols-2 gap-3">
                    {(['Pending', 'Picked', 'In Transit', 'Delivered', 'Returned', 'Cancelled'] as const).map((status) => (
                      <button
                        key={status}
                        onClick={() => updateShippingStatus(selectedOrder.id!, status)}
                        className={`py-4 rounded-2xl text-xs font-black uppercase tracking-wider transition-all border ${
                          selectedOrder.shipping?.status === status 
                            ? 'bg-blue-600 text-white border-blue-600 shadow-lg' 
                            : 'bg-white text-gray-500 border-gray-100 hover:border-blue-200 hover:text-blue-600'
                        }`}
                      >
                        {status === 'Pending' ? 'Chờ lấy' : 
                         status === 'Picked' ? 'Đã lấy' : 
                         status === 'In Transit' ? 'Đang giao' : 
                         status === 'Delivered' ? 'Thành công' : 
                         status === 'Returned' ? 'Chuyển hoàn' : 'Đã hủy'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-8 bg-blue-50 rounded-[2.5rem] border border-blue-100 space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold text-blue-600">Phí vận chuyển</p>
                    <p className="text-lg font-black text-blue-900">{(selectedOrder.shipping?.shippingFee || 0).toLocaleString('vi-VN')}đ</p>
                  </div>
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold text-blue-600">Tiền thu hộ (COD)</p>
                    <p className="text-lg font-black text-blue-900">{(selectedOrder.shipping?.codAmount || (selectedOrder.totalAmount - selectedOrder.depositAmount)).toLocaleString('vi-VN')}đ</p>
                  </div>
                  <div className="pt-4 border-t border-blue-200 flex items-center justify-between">
                    <p className="text-sm font-black text-blue-700">Tổng cộng</p>
                    <p className="text-2xl font-black text-blue-900">
                      {( (selectedOrder.shipping?.shippingFee || 0) + (selectedOrder.shipping?.codAmount || (selectedOrder.totalAmount - selectedOrder.depositAmount)) ).toLocaleString('vi-VN')}đ
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <h5 className="text-lg font-black text-gray-900 flex items-center gap-2">
                    <AlertCircle className="w-5 h-5 text-amber-500" />
                    Ghi chú vận chuyển
                  </h5>
                  <textarea
                    className="w-full px-6 py-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold resize-none"
                    rows={4}
                    placeholder="Khách hẹn giao buổi chiều, gọi trước khi giao..."
                    value={selectedOrder.shipping?.notes || ''}
                    onChange={async (e) => {
                      const notes = e.target.value;
                      const shipping = { ...(selectedOrder.shipping || { carrier: 'GHTK', trackingNumber: '', shippingFee: 0, codAmount: 0, status: 'Pending' }), notes };
                      await updateDoc(doc(db, 'orders', selectedOrder.id!), { shipping });
                      setSelectedOrder({ ...selectedOrder, shipping });
                    }}
                  />
                </div>
              </div>
              <div className="p-8 border-t border-gray-100 bg-gray-50/50">
                <button
                  onClick={() => setIsDetailOpen(false)}
                  className="w-full bg-gray-900 text-white font-black py-5 rounded-2xl shadow-lg hover:bg-black transition-all active:scale-95"
                >
                  Đóng chi tiết
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
