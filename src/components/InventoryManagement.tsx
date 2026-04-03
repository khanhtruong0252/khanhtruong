import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, query, getDocs, addDoc, updateDoc, doc, deleteDoc, orderBy, limit, where } from 'firebase/firestore';
import { Package, Plus, Search, Filter, ArrowUpRight, ArrowDownLeft, AlertTriangle, Edit2, Trash2, History, Loader2, X, Save, MoreVertical } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Product, StockMovement } from '../types';

export const InventoryManagement = ({ userRole }: { userRole: 'admin' | 'staff' | null }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isStockModalOpen, setIsStockModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [stockHistory, setStockHistory] = useState<StockMovement[]>([]);
  
  const [formData, setFormData] = useState({
    sku: '',
    name: '',
    category: '',
    price: 0,
    costPrice: 0,
    minStock: 5,
    unit: 'Cái',
  });

  const [stockData, setStockData] = useState({
    type: 'In' as 'In' | 'Out' | 'Adjustment',
    quantity: 0,
    reason: '',
  });

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    setIsLoading(true);
    try {
      const q = query(collection(db, 'products'), orderBy('name'));
      const querySnapshot = await getDocs(q);
      const data = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
      setProducts(data);
    } catch (error) {
      console.error("Error fetching products:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    try {
      if (selectedProduct) {
        await updateDoc(doc(db, 'products', selectedProduct.id!), {
          ...formData,
          updatedAt: now,
        });
      } else {
        await addDoc(collection(db, 'products'), {
          ...formData,
          stock: 0,
          createdAt: now,
          updatedAt: now,
        });
      }
      setIsModalOpen(false);
      fetchProducts();
    } catch (error) {
      console.error("Error saving product:", error);
    }
  };

  const handleStockAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;

    const now = new Date().toISOString();
    const newStock = stockData.type === 'In' 
      ? selectedProduct.stock + stockData.quantity 
      : stockData.type === 'Out' 
        ? selectedProduct.stock - stockData.quantity 
        : stockData.quantity;

    try {
      // 1. Update product stock
      await updateDoc(doc(db, 'products', selectedProduct.id!), {
        stock: newStock,
        updatedAt: now,
      });

      // 2. Add stock movement record
      await addDoc(collection(db, 'stockMovements'), {
        productId: selectedProduct.id,
        type: stockData.type,
        quantity: stockData.quantity,
        reason: stockData.reason,
        staffId: auth.currentUser?.uid || 'system',
        createdAt: now,
      });

      setIsStockModalOpen(false);
      setStockData({ type: 'In', quantity: 0, reason: '' });
      fetchProducts();
    } catch (error) {
      console.error("Error adjusting stock:", error);
    }
  };

  const fetchHistory = async (productId: string) => {
    setIsHistoryOpen(true);
    try {
      const q = query(
        collection(db, 'stockMovements'), 
        where('productId', '==', productId),
        orderBy('createdAt', 'desc'),
        limit(20)
      );
      const querySnapshot = await getDocs(q);
      const data = querySnapshot.docs.map(doc => doc.data() as StockMovement);
      setStockHistory(data);
    } catch (error) {
      console.error("Error fetching history:", error);
    }
  };

  const filteredProducts = products.filter(p => 
    (p.name.toLowerCase().includes(searchTerm.toLowerCase()) || p.sku.toLowerCase().includes(searchTerm.toLowerCase())) &&
    (filterCategory === 'All' || p.category === filterCategory)
  );

  const categories = ['All', ...Array.from(new Set(products.map(p => p.category)))];

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h3 className="text-3xl font-black text-gray-900 tracking-tight">Quản lý kho hàng</h3>
          <p className="text-gray-500 font-medium">Theo dõi tồn kho, nhập xuất và lịch sử biến động.</p>
        </div>
        <button
          onClick={() => {
            setSelectedProduct(null);
            setFormData({ sku: '', name: '', category: '', price: 0, costPrice: 0, minStock: 5, unit: 'Cái' });
            setIsModalOpen(true);
          }}
          className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 px-8 rounded-2xl transition-all shadow-lg hover:shadow-xl active:scale-95 flex items-center gap-2"
        >
          <Plus className="w-6 h-6" />
          Thêm sản phẩm
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="md:col-span-2 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Tìm theo tên hoặc mã SKU..."
            className="w-full pl-12 pr-4 py-4 bg-white border border-gray-100 rounded-2xl shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all font-medium"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="relative">
          <Filter className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
          <select
            className="w-full pl-12 pr-4 py-4 bg-white border border-gray-100 rounded-2xl shadow-sm focus:ring-2 focus:ring-blue-500 transition-all font-medium appearance-none"
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
          >
            {categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="bg-amber-50 border border-amber-100 p-4 rounded-2xl flex items-center gap-4">
          <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center text-amber-600">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold text-amber-600 uppercase tracking-wider">Sắp hết hàng</p>
            <p className="text-xl font-black text-amber-700">{products.filter(p => p.stock <= p.minStock).length}</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-gray-50/50 border-b border-gray-100">
                <th className="px-8 py-6 text-xs font-black text-gray-400 uppercase tracking-widest">Sản phẩm</th>
                <th className="px-8 py-6 text-xs font-black text-gray-400 uppercase tracking-widest">Phân loại</th>
                <th className="px-8 py-6 text-xs font-black text-gray-400 uppercase tracking-widest">Giá bán</th>
                <th className="px-8 py-6 text-xs font-black text-gray-400 uppercase tracking-widest">Tồn kho</th>
                <th className="px-8 py-6 text-xs font-black text-gray-400 uppercase tracking-widest text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-8 py-20 text-center">
                    <Loader2 className="w-12 h-12 animate-spin mx-auto text-blue-500 mb-4" />
                    <p className="text-gray-500 font-bold">Đang tải kho hàng...</p>
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-8 py-20 text-center text-gray-400 font-medium">
                    Không tìm thấy sản phẩm nào.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => (
                  <tr key={product.id} className="hover:bg-gray-50/50 transition-colors group">
                    <td className="px-8 py-6">
                      <div className="flex items-center gap-4">
                        <div className="w-14 h-14 bg-gray-50 rounded-2xl flex items-center justify-center text-gray-400 group-hover:bg-blue-50 group-hover:text-blue-500 transition-colors">
                          <Package className="w-7 h-7" />
                        </div>
                        <div>
                          <p className="font-black text-gray-900 text-lg">{product.name}</p>
                          <p className="text-sm text-gray-400 font-bold tracking-wider">{product.sku}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-8 py-6">
                      <span className="px-4 py-1.5 bg-gray-100 text-gray-600 rounded-full text-xs font-black uppercase tracking-wider">
                        {product.category}
                      </span>
                    </td>
                    <td className="px-8 py-6">
                      <p className="font-black text-gray-900">{product.price.toLocaleString('vi-VN')}đ</p>
                      {userRole === 'admin' && (
                        <p className="text-xs text-gray-400 font-bold">Vốn: {product.costPrice.toLocaleString('vi-VN')}đ</p>
                      )}
                    </td>
                    <td className="px-8 py-6">
                      <div className="flex items-center gap-3">
                        <span className={`text-xl font-black ${product.stock <= product.minStock ? 'text-red-500' : 'text-gray-900'}`}>
                          {product.stock}
                        </span>
                        <span className="text-xs text-gray-400 font-bold uppercase">{product.unit}</span>
                        {product.stock <= product.minStock && (
                          <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                        )}
                      </div>
                    </td>
                    <td className="px-8 py-6 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => {
                            setSelectedProduct(product);
                            setIsStockModalOpen(true);
                          }}
                          className="p-3 text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                          title="Nhập/Xuất kho"
                        >
                          <ArrowUpRight className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => fetchHistory(product.id!)}
                          className="p-3 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-xl transition-all"
                          title="Lịch sử"
                        >
                          <History className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => {
                            setSelectedProduct(product);
                            setFormData({
                              sku: product.sku,
                              name: product.name,
                              category: product.category,
                              price: product.price,
                              costPrice: product.costPrice,
                              minStock: product.minStock,
                              unit: product.unit,
                            });
                            setIsModalOpen(true);
                          }}
                          className="p-3 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                        >
                          <Edit2 className="w-5 h-5" />
                        </button>
                        {userRole === 'admin' && (
                          <button
                            onClick={async () => {
                              if (window.confirm('Xóa sản phẩm này?')) {
                                await deleteDoc(doc(db, 'products', product.id!));
                                fetchProducts();
                              }
                            }}
                            className="p-3 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-2xl overflow-hidden"
            >
              <div className="p-8 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                <h4 className="text-2xl font-black text-gray-900">
                  {selectedProduct ? 'Sửa sản phẩm' : 'Thêm sản phẩm mới'}
                </h4>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-gray-200 rounded-full transition-all">
                  <X className="w-6 h-6 text-gray-400" />
                </button>
              </div>
              <form onSubmit={handleSaveProduct} className="p-8 space-y-6">
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-black text-gray-700 uppercase tracking-wider ml-1">Mã SKU</label>
                    <input
                      type="text"
                      required
                      className="w-full px-6 py-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold"
                      value={formData.sku}
                      onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-black text-gray-700 uppercase tracking-wider ml-1">Danh mục</label>
                    <input
                      type="text"
                      required
                      className="w-full px-6 py-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold"
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-black text-gray-700 uppercase tracking-wider ml-1">Tên sản phẩm</label>
                  <input
                    type="text"
                    required
                    className="w-full px-6 py-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>
                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-sm font-black text-gray-700 uppercase tracking-wider ml-1">Giá bán</label>
                      <input
                        type="number"
                        required
                        className="w-full px-6 py-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold"
                        value={formData.price}
                        onChange={(e) => setFormData({ ...formData, price: parseInt(e.target.value) })}
                      />
                    </div>
                    {userRole === 'admin' && (
                      <div className="space-y-2">
                        <label className="text-sm font-black text-gray-700 uppercase tracking-wider ml-1">Giá vốn</label>
                        <input
                          type="number"
                          required
                          className="w-full px-6 py-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold"
                          value={formData.costPrice}
                          onChange={(e) => setFormData({ ...formData, costPrice: parseInt(e.target.value) })}
                        />
                      </div>
                    )}
                  </div>
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-black text-gray-700 uppercase tracking-wider ml-1">Tồn tối thiểu</label>
                    <input
                      type="number"
                      required
                      className="w-full px-6 py-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold"
                      value={formData.minStock}
                      onChange={(e) => setFormData({ ...formData, minStock: parseInt(e.target.value) })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-black text-gray-700 uppercase tracking-wider ml-1">Đơn vị</label>
                    <input
                      type="text"
                      required
                      className="w-full px-6 py-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold"
                      value={formData.unit}
                      onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    />
                  </div>
                </div>
                <div className="pt-4 flex gap-4">
                  <button type="submit" className="flex-1 bg-blue-600 text-white font-black py-5 rounded-2xl shadow-lg hover:bg-blue-700 transition-all active:scale-95 flex items-center justify-center gap-2">
                    <Save className="w-6 h-6" />
                    Lưu sản phẩm
                  </button>
                  <button type="button" onClick={() => setIsModalOpen(false)} className="px-8 py-5 bg-gray-100 text-gray-600 font-black rounded-2xl hover:bg-gray-200 transition-all">
                    Hủy
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Stock Adjustment Modal */}
      <AnimatePresence>
        {isStockModalOpen && selectedProduct && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-md overflow-hidden"
            >
              <div className="p-8 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                <div>
                  <h4 className="text-2xl font-black text-gray-900">Điều chỉnh kho</h4>
                  <p className="text-sm text-gray-500 font-bold">{selectedProduct.name}</p>
                </div>
                <button onClick={() => setIsStockModalOpen(false)} className="p-2 hover:bg-gray-200 rounded-full transition-all">
                  <X className="w-6 h-6 text-gray-400" />
                </button>
              </div>
              <form onSubmit={handleStockAdjustment} className="p-8 space-y-6">
                <div className="flex p-1 bg-gray-100 rounded-2xl">
                  {(['In', 'Out', 'Adjustment'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setStockData({ ...stockData, type })}
                      className={`flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                        stockData.type === type ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                      }`}
                    >
                      {type === 'In' ? 'Nhập' : type === 'Out' ? 'Xuất' : 'Cân đối'}
                    </button>
                  ))}
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-black text-gray-700 uppercase tracking-wider ml-1">Số lượng</label>
                  <input
                    type="number"
                    required
                    className="w-full px-6 py-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold text-2xl text-center"
                    value={stockData.quantity}
                    onChange={(e) => setStockData({ ...stockData, quantity: parseInt(e.target.value) })}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-black text-gray-700 uppercase tracking-wider ml-1">Lý do</label>
                  <textarea
                    required
                    className="w-full px-6 py-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold resize-none"
                    rows={3}
                    placeholder="Nhập hàng mới, trả hàng, lỗi sản phẩm..."
                    value={stockData.reason}
                    onChange={(e) => setStockData({ ...stockData, reason: e.target.value })}
                  />
                </div>
                <button type="submit" className="w-full bg-blue-600 text-white font-black py-5 rounded-2xl shadow-lg hover:bg-blue-700 transition-all active:scale-95">
                  Xác nhận thay đổi
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* History Slide-over */}
      <AnimatePresence>
        {isHistoryOpen && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-sm">
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col"
            >
              <div className="p-8 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                <h4 className="text-2xl font-black text-gray-900">Lịch sử kho</h4>
                <button onClick={() => setIsHistoryOpen(false)} className="p-2 hover:bg-gray-200 rounded-full transition-all">
                  <X className="w-6 h-6 text-gray-400" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-8 space-y-6">
                {stockHistory.map((item, idx) => (
                  <div key={idx} className="flex gap-4 relative">
                    {idx !== stockHistory.length - 1 && (
                      <div className="absolute left-6 top-12 bottom-0 w-0.5 bg-gray-100" />
                    )}
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                      item.type === 'In' ? 'bg-emerald-50 text-emerald-600' : 
                      item.type === 'Out' ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'
                    }`}>
                      {item.type === 'In' ? <ArrowDownLeft className="w-6 h-6" /> : 
                       item.type === 'Out' ? <ArrowUpRight className="w-6 h-6" /> : <Package className="w-6 h-6" />}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <p className="font-black text-gray-900">
                          {item.type === 'In' ? 'Nhập kho' : item.type === 'Out' ? 'Xuất kho' : 'Điều chỉnh'}
                          <span className="ml-2 text-lg">
                            {item.type === 'Out' ? '-' : '+'}{item.quantity}
                          </span>
                        </p>
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                          {new Date(item.createdAt).toLocaleDateString('vi-VN')}
                        </p>
                      </div>
                      <p className="text-sm text-gray-500 font-medium">{item.reason}</p>
                      <p className="text-[10px] font-bold text-blue-500 uppercase tracking-widest mt-2">NV: {item.staffId}</p>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
