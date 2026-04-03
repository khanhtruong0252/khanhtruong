import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, query, getDocs, addDoc, updateDoc, doc, where, orderBy, setDoc } from 'firebase/firestore';
import { Search, Plus, UserPlus, Phone, Tag, StickyNote, X, Edit2, DollarSign, ShoppingBag, AlertTriangle, Filter, Download, History, MapPin, PlusCircle, Trash2, ShoppingCart } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Customer, CustomerAddress, Order } from '../types';
import Papa from 'papaparse';

const CUSTOMER_TAGS = ['VIP', 'Frequent Buyer', 'Slow Payer', 'High Value', 'New Customer'];

export const CustomerManagement = ({ setActiveTab }: { setActiveTab: (tab: string) => void }) => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  
  // Filters
  const [filterType, setFilterType] = useState<string>('All');
  const [filterTag, setFilterTag] = useState<string>('All');
  const [filterDebt, setFilterDebt] = useState<boolean>(false);

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    zaloName: '',
    type: 'Retail' as const,
    source: 'Manual',
    tags: [] as string[],
    addresses: [{ address: '', isDefault: true }] as CustomerAddress[],
    notes: '',
  });

  useEffect(() => {
    fetchCustomers();
  }, []);

  const fetchCustomers = async () => {
    const q = query(collection(db, 'customers'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    setCustomers(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const customerData = {
        ...formData,
        totalRevenue: editingCustomer?.totalRevenue || 0,
        totalOrders: editingCustomer?.totalOrders || 0,
        totalPaid: editingCustomer?.totalPaid || 0,
        outstandingDebt: editingCustomer?.outstandingDebt || 0,
        interactionLog: editingCustomer?.interactionLog || [{
          type: 'System',
          content: editingCustomer ? 'Cập nhật thông tin khách hàng' : 'Khởi tạo khách hàng mới',
          date: new Date().toISOString(),
          staffId: auth.currentUser?.uid || 'system'
        }],
      };

      if (editingCustomer) {
        await updateDoc(doc(db, 'customers', editingCustomer.phone), customerData);
      } else {
        // Use phone as document ID for uniqueness and performance
        await setDoc(doc(db, 'customers', formData.phone), {
          ...customerData,
          createdBy: auth.currentUser?.uid,
          createdAt: new Date().toISOString(),
        });
      }
      setIsModalOpen(false);
      setEditingCustomer(null);
      resetForm();
      fetchCustomers();
    } catch (error) {
      console.error("Error saving customer:", error);
    }
  };

  const resetForm = () => {
    setFormData({ 
      name: '', 
      phone: '', 
      zaloName: '', 
      type: 'Retail', 
      source: 'Manual',
      tags: [],
      addresses: [{ address: '', isDefault: true }],
      notes: '' 
    });
  };

  const handleExportCSV = () => {
    const data = customers.map(c => ({
      'Tên': c.name,
      'SĐT': c.phone,
      'Loại': c.type,
      'Doanh thu': c.totalRevenue,
      'Nợ': c.outstandingDebt,
      'Tags': c.tags.join(', '),
      'Ngày tạo': new Date(c.createdAt).toLocaleDateString('vi-VN')
    }));
    const csv = Papa.unparse(data);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `customers_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredCustomers = customers.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchTerm.toLowerCase()) || c.phone.includes(searchTerm);
    const matchesType = filterType === 'All' || c.type === filterType;
    const matchesTag = filterTag === 'All' || c.tags.includes(filterTag);
    const matchesDebt = !filterDebt || c.outstandingDebt > 0;
    return matchesSearch && matchesType && matchesTag && matchesDebt;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-96">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Tìm theo tên hoặc số điện thoại..."
              className="w-full pl-12 pr-4 py-3 bg-white border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all shadow-sm"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button
              onClick={handleExportCSV}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-gray-200 text-gray-600 font-bold py-3 px-6 rounded-2xl hover:bg-gray-50 transition-all shadow-sm"
            >
              <Download className="w-5 h-5" />
              Xuất Excel
            </button>
            <button
              onClick={() => {
                setEditingCustomer(null);
                resetForm();
                setIsModalOpen(true);
              }}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-2xl transition-all shadow-lg hover:shadow-xl active:scale-95"
            >
              <UserPlus className="w-5 h-5" />
              Thêm khách hàng
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-4 bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-bold text-gray-500">
            <Filter className="w-4 h-4" />
            Bộ lọc:
          </div>
          <select 
            className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
          >
            <option value="All">Tất cả loại</option>
            <option value="Retail">Bán lẻ</option>
            <option value="Wholesale">Bán sỉ</option>
            <option value="Livestream">Livestream</option>
          </select>
          <select 
            className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            value={filterTag}
            onChange={(e) => setFilterTag(e.target.value)}
          >
            <option value="All">Tất cả Tag</option>
            {CUSTOMER_TAGS.map(tag => <option key={tag} value={tag}>{tag}</option>)}
          </select>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input 
              type="checkbox" 
              checked={filterDebt}
              onChange={(e) => setFilterDebt(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm font-bold text-gray-600">Đang nợ</span>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredCustomers.map((customer) => (
          <motion.div
            layout
            key={customer.phone}
            onClick={() => {
              setSelectedCustomer(customer);
              setIsDetailOpen(true);
            }}
            className={cn(
              "bg-white p-6 rounded-3xl shadow-sm border hover:shadow-md transition-all relative group cursor-pointer",
              customer.outstandingDebt > 1000000 ? "border-red-100 bg-red-50/10" : "border-gray-100"
            )}
          >
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-4">
                <div className={cn(
                  "w-14 h-14 rounded-2xl flex items-center justify-center font-bold text-xl",
                  customer.tags.includes('VIP') ? "bg-amber-100 text-amber-600" : "bg-blue-50 text-blue-600"
                )}>
                  {customer.name.charAt(0)}
                </div>
                <div>
                  <h4 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                    {customer.name}
                    {customer.outstandingDebt > 0 && <AlertTriangle className="w-4 h-4 text-red-500" />}
                  </h4>
                  <div className="flex flex-wrap gap-1 mt-1">
                    <span className={cn(
                      "text-[10px] font-bold px-2 py-0.5 rounded-lg uppercase tracking-wider",
                      customer.type === 'Wholesale' ? "bg-purple-50 text-purple-600" : 
                      customer.type === 'Livestream' ? "bg-orange-50 text-orange-600" : "bg-blue-50 text-blue-600"
                    )}>
                      {customer.type}
                    </span>
                    {customer.tags.slice(0, 2).map(tag => (
                      <span key={tag} className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-gray-100 text-gray-600 uppercase tracking-wider">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setEditingCustomer(customer);
                  setFormData({
                    name: customer.name,
                    phone: customer.phone,
                    zaloName: customer.zaloName || '',
                    type: customer.type,
                    source: customer.source || 'Manual',
                    tags: customer.tags || [],
                    addresses: customer.addresses || [{ address: '', isDefault: true }],
                    notes: customer.notes || '',
                  });
                  setIsModalOpen(true);
                }}
                className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all opacity-0 group-hover:opacity-100"
              >
                <Edit2 className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 mb-4">
              <div className="bg-gray-50 p-3 rounded-2xl">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Doanh thu</p>
                <p className="font-bold text-gray-900">{(customer.totalRevenue || 0).toLocaleString('vi-VN')}đ</p>
              </div>
              <div className={cn(
                "p-3 rounded-2xl",
                customer.outstandingDebt > 0 ? "bg-red-50" : "bg-emerald-50"
              )}>
                <p className={cn(
                  "text-[10px] font-bold uppercase tracking-widest mb-1",
                  customer.outstandingDebt > 0 ? "text-red-400" : "text-emerald-400"
                )}>Dư nợ</p>
                <p className={cn(
                  "font-bold",
                  customer.outstandingDebt > 0 ? "text-red-600" : "text-emerald-600"
                )}>{(customer.outstandingDebt || 0).toLocaleString('vi-VN')}đ</p>
              </div>
            </div>

            <div className="space-y-2 text-sm text-gray-600">
              <div className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-gray-400" />
                <span className="font-medium">{customer.phone}</span>
              </div>
              <div className="flex items-center gap-3">
                <ShoppingBag className="w-4 h-4 text-gray-400" />
                <span>{customer.totalOrders || 0} đơn hàng</span>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Modal */}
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
              className="bg-white rounded-3xl shadow-2xl w-full max-w-lg relative z-10 overflow-hidden"
            >
              <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                <h3 className="text-xl font-bold text-gray-900">
                  {editingCustomer ? 'Cập nhật khách hàng' : 'Thêm khách hàng mới'}
                </h3>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-gray-200 rounded-xl transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="p-8 space-y-6 max-h-[70vh] overflow-y-auto">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 ml-1">Họ và tên</label>
                    <input
                      required
                      type="text"
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                      value={formData.name}
                      onChange={(e) => setFormData({...formData, name: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 ml-1">Số điện thoại</label>
                    <input
                      required
                      disabled={!!editingCustomer}
                      type="tel"
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all disabled:opacity-50"
                      value={formData.phone}
                      onChange={(e) => setFormData({...formData, phone: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 ml-1">Tên Zalo</label>
                    <input
                      type="text"
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                      value={formData.zaloName}
                      onChange={(e) => setFormData({...formData, zaloName: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 ml-1">Loại khách</label>
                    <select
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                      value={formData.type}
                      onChange={(e) => setFormData({...formData, type: e.target.value as any})}
                    >
                      <option value="Retail">Bán lẻ</option>
                      <option value="Wholesale">Bán sỉ</option>
                      <option value="Livestream">Livestream</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-bold text-gray-700 ml-1">Tags</label>
                  <div className="flex flex-wrap gap-2">
                    {CUSTOMER_TAGS.map(tag => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          const newTags = formData.tags.includes(tag) 
                            ? formData.tags.filter(t => t !== tag)
                            : [...formData.tags, tag];
                          setFormData({...formData, tags: newTags});
                        }}
                        className={cn(
                          "px-3 py-1.5 rounded-xl text-xs font-bold border transition-all",
                          formData.tags.includes(tag)
                            ? "bg-blue-600 text-white border-blue-600"
                            : "bg-gray-50 text-gray-500 border-gray-200 hover:border-blue-200"
                        )}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-bold text-gray-700 ml-1">Địa chỉ</label>
                    <button 
                      type="button"
                      onClick={() => setFormData({...formData, addresses: [...formData.addresses, { address: '', isDefault: false }]})}
                      className="text-blue-600 text-xs font-bold flex items-center gap-1 hover:underline"
                    >
                      <PlusCircle className="w-3 h-3" /> Thêm địa chỉ
                    </button>
                  </div>
                  {formData.addresses.map((addr, idx) => (
                    <div key={idx} className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Nhập địa chỉ..."
                        className="flex-1 px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                        value={addr.address}
                        onChange={(e) => {
                          const newAddrs = [...formData.addresses];
                          newAddrs[idx].address = e.target.value;
                          setFormData({...formData, addresses: newAddrs});
                        }}
                      />
                      {formData.addresses.length > 1 && (
                        <button 
                          type="button"
                          onClick={() => setFormData({...formData, addresses: formData.addresses.filter((_, i) => i !== idx)})}
                          className="p-3 text-red-400 hover:bg-red-50 rounded-2xl transition-all"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-bold text-gray-700 ml-1">Ghi chú</label>
                  <textarea
                    rows={3}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-none"
                    value={formData.notes}
                    onChange={(e) => setFormData({...formData, notes: e.target.value})}
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-2xl transition-all shadow-lg hover:shadow-xl active:scale-95"
                >
                  {editingCustomer ? 'Lưu thay đổi' : 'Tạo khách hàng'}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Detail Modal */}
      <AnimatePresence>
        {isDetailOpen && selectedCustomer && (
          <div className="fixed inset-0 z-50 flex items-center justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsDetailOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="bg-white h-full w-full max-w-2xl relative z-10 shadow-2xl flex flex-col"
            >
              <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-white sticky top-0 z-10">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600 font-bold text-xl">
                    {selectedCustomer.name.charAt(0)}
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-gray-900">{selectedCustomer.name}</h3>
                    <p className="text-sm text-gray-500 font-medium">{selectedCustomer.phone}</p>
                  </div>
                </div>
                <button onClick={() => setIsDetailOpen(false)} className="p-2 hover:bg-gray-100 rounded-xl transition-colors">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-8 space-y-10">
                {/* Stats Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="bg-gray-50 p-4 rounded-3xl">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Tổng mua</p>
                    <p className="text-lg font-bold text-gray-900">{(selectedCustomer.totalRevenue || 0).toLocaleString('vi-VN')}đ</p>
                  </div>
                  <div className="bg-gray-50 p-4 rounded-3xl">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Đã trả</p>
                    <p className="text-lg font-bold text-emerald-600">{(selectedCustomer.totalPaid || 0).toLocaleString('vi-VN')}đ</p>
                  </div>
                  <div className={cn("p-4 rounded-3xl", selectedCustomer.outstandingDebt > 0 ? "bg-red-50" : "bg-gray-50")}>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Còn nợ</p>
                    <p className={cn("text-lg font-bold", selectedCustomer.outstandingDebt > 0 ? "text-red-600" : "text-gray-900")}>
                      {(selectedCustomer.outstandingDebt || 0).toLocaleString('vi-VN')}đ
                    </p>
                  </div>
                  <div className="bg-gray-50 p-4 rounded-3xl">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Đơn hàng</p>
                    <p className="text-lg font-bold text-gray-900">{selectedCustomer.totalOrders || 0}</p>
                  </div>
                </div>

                {/* Tags & Source */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-3">
                    <h5 className="text-sm font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2">
                      <Tag className="w-4 h-4" /> Phân loại & Tags
                    </h5>
                    <div className="flex flex-wrap gap-2">
                      <span className="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-600 text-xs font-bold border border-blue-100">
                        {selectedCustomer.type}
                      </span>
                      {selectedCustomer.tags.map(tag => (
                        <span key={tag} className="px-3 py-1.5 rounded-xl bg-gray-100 text-gray-600 text-xs font-bold">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-3">
                    <h5 className="text-sm font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2">
                      <PlusCircle className="w-4 h-4" /> Nguồn khách
                    </h5>
                    <p className="text-gray-700 font-medium">{selectedCustomer.source || 'Manual'}</p>
                  </div>
                </div>

                {/* Addresses */}
                <div className="space-y-4">
                  <h5 className="text-sm font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2">
                    <MapPin className="w-4 h-4" /> Địa chỉ giao hàng
                  </h5>
                  <div className="space-y-2">
                    {selectedCustomer.addresses?.map((addr, idx) => (
                      <div key={idx} className="flex items-center gap-3 p-4 bg-gray-50 rounded-2xl border border-gray-100">
                        <MapPin className="w-5 h-5 text-gray-400" />
                        <span className="text-gray-700 font-medium">{addr.address}</span>
                        {addr.isDefault && <span className="ml-auto text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded-lg">Mặc định</span>}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Interaction Log */}
                <div className="space-y-6">
                  <h5 className="text-sm font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2">
                    <History className="w-4 h-4" /> Nhật ký tương tác
                  </h5>
                  <div className="space-y-6 relative before:absolute before:left-4 before:top-2 before:bottom-2 before:w-0.5 before:bg-gray-100">
                    {selectedCustomer.interactionLog?.slice().reverse().map((log, idx) => (
                      <div key={idx} className="relative pl-10">
                        <div className={cn(
                          "absolute left-2.5 top-1.5 w-3 h-3 rounded-full border-2 border-white shadow-sm",
                          log.type === 'Order' ? "bg-blue-500" :
                          log.type === 'Payment' ? "bg-emerald-500" :
                          log.type === 'Note' ? "bg-amber-500" : "bg-gray-400"
                        )} />
                        <div className="bg-gray-50 p-4 rounded-2xl">
                          <div className="flex justify-between items-start mb-1">
                            <span className="text-xs font-bold text-gray-400">{new Date(log.date).toLocaleString('vi-VN')}</span>
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">NV: {log.staffId}</span>
                          </div>
                          <p className="text-sm text-gray-700 font-medium">{log.content}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-6 border-t border-gray-100 bg-gray-50/50 grid grid-cols-2 gap-4">
                <button 
                  onClick={() => setActiveTab('orders')}
                  className="flex items-center justify-center gap-2 bg-blue-600 text-white font-bold py-4 rounded-2xl shadow-lg hover:bg-blue-700 transition-all active:scale-95"
                >
                  <ShoppingCart className="w-5 h-5" />
                  Tạo đơn mới
                </button>
                <button 
                  onClick={() => {
                    setEditingCustomer(selectedCustomer);
                    setFormData({
                      name: selectedCustomer.name,
                      phone: selectedCustomer.phone,
                      zaloName: selectedCustomer.zaloName || '',
                      type: selectedCustomer.type,
                      source: selectedCustomer.source || 'Manual',
                      tags: selectedCustomer.tags || [],
                      addresses: selectedCustomer.addresses || [{ address: '', isDefault: true }],
                      notes: selectedCustomer.notes || '',
                    });
                    setIsDetailOpen(false);
                    setIsModalOpen(true);
                  }}
                  className="flex items-center justify-center gap-2 bg-white border border-gray-200 text-gray-700 font-bold py-4 rounded-2xl shadow-sm hover:bg-gray-50 transition-all active:scale-95"
                >
                  <Edit2 className="w-5 h-5" />
                  Sửa thông tin
                </button>
              </div>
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
