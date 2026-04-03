import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, addDoc, query, where, getDocs, limit, orderBy, updateDoc, doc, onSnapshot, getDoc, setDoc } from 'firebase/firestore';
import { Radio, Send, Loader2, CheckCircle2, AlertCircle, ShoppingBag, User, Phone, Plus, History, Play, Square, Calendar, BarChart3, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Order, Customer, LivestreamSession } from '../types';

export const LivestreamMode = () => {
  const [sessions, setSessions] = useState<LivestreamSession[]>([]);
  const [activeSession, setActiveSession] = useState<LivestreamSession | null>(null);
  const [isCreatingSession, setIsCreatingSession] = useState(false);
  const [inputText, setInputText] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [parsedOrder, setParsedOrder] = useState<any>(null);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [isLoading, setIsLoading] = useState(true);

  const [sessionForm, setSessionForm] = useState({
    title: '',
    notes: '',
  });

  useEffect(() => {
    const q = query(collection(db, 'livestreamSessions'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snap) => {
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as LivestreamSession));
      setSessions(data);
      const active = data.find(s => s.status === 'Live');
      if (active) setActiveSession(active);
      setIsLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    try {
      const newSession: LivestreamSession = {
        title: sessionForm.title,
        date: now,
        status: 'Live',
        totalRevenue: 0,
        totalOrders: 0,
        notes: sessionForm.notes,
        createdAt: now,
      };
      const docRef = await addDoc(collection(db, 'livestreamSessions'), newSession);
      setActiveSession({ ...newSession, id: docRef.id });
      setIsCreatingSession(false);
      setSessionForm({ title: '', notes: '' });
    } catch (error) {
      console.error("Error creating session:", error);
    }
  };

  const handleEndSession = async () => {
    if (!activeSession) return;
    if (!window.confirm('Kết thúc phiên Livestream này?')) return;
    try {
      await updateDoc(doc(db, 'livestreamSessions', activeSession.id!), {
        status: 'Ended'
      });
      setActiveSession(null);
    } catch (error) {
      console.error("Error ending session:", error);
    }
  };

  const handleParse = async () => {
    if (!inputText.trim()) return;
    setIsParsing(true);
    setStatus('idle');
    try {
      const response = await fetch('/api/parse-livestream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: inputText }),
      });
      const data = await response.json();
      if (data.error) throw new Error(data.error);
      setParsedOrder(data);
    } catch (error) {
      console.error("Parsing error:", error);
      setStatus('error');
    } finally {
      setIsParsing(false);
    }
  };

  const generateOrderCode = () => {
    const date = new Date();
    const prefix = "LS";
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `${prefix}${date.getFullYear()}${random}`;
  };

  const handleConfirm = async () => {
    if (!parsedOrder) return;
    try {
      const customerRef = doc(db, 'customers', parsedOrder.customerPhone);
      const customerSnap = await getDoc(customerRef);
      
      const now = new Date().toISOString();
      const orderCode = generateOrderCode();

      if (!customerSnap.exists()) {
        await setDoc(customerRef, {
          phone: parsedOrder.customerPhone,
          name: parsedOrder.customerName || 'Khách Livestream',
          type: 'Livestream',
          tags: ['New Customer'],
          source: activeSession ? `Live: ${activeSession.title}` : 'Livestream',
          addresses: [],
          totalRevenue: parsedOrder.totalAmount,
          totalOrders: 1,
          totalPaid: 0,
          outstandingDebt: parsedOrder.totalAmount,
          interactionLog: [{
            type: 'Order',
            content: `Đơn hàng đầu tiên từ Livestream: ${orderCode}`,
            date: now,
            staffId: auth.currentUser?.uid || 'system'
          }],
          createdBy: auth.currentUser?.uid,
          createdAt: now,
        });
      } else {
        const customerData = customerSnap.data();
        await updateDoc(customerRef, {
          totalRevenue: (customerData.totalRevenue || 0) + parsedOrder.totalAmount,
          totalOrders: (customerData.totalOrders || 0) + 1,
          outstandingDebt: (customerData.outstandingDebt || 0) + parsedOrder.totalAmount,
          interactionLog: [...(customerData.interactionLog || []), {
            type: 'Order',
            content: `Đơn hàng Livestream: ${orderCode}`,
            date: now,
            staffId: auth.currentUser?.uid || 'system'
          }]
        });
      }

      await addDoc(collection(db, 'orders'), {
        orderCode,
        customerPhone: parsedOrder.customerPhone,
        items: parsedOrder.items,
        totalAmount: parsedOrder.totalAmount,
        depositAmount: 0,
        paymentStatus: 'Pending',
        orderStatus: 'New',
        notes: `Livestream: ${inputText}${activeSession ? ` (Phiên: ${activeSession.title})` : ''}`,
        staffId: auth.currentUser?.uid || '',
        createdAt: now,
      } as Order);

      // Update session stats
      if (activeSession) {
        await updateDoc(doc(db, 'livestreamSessions', activeSession.id!), {
          totalRevenue: (activeSession.totalRevenue || 0) + parsedOrder.totalAmount,
          totalOrders: (activeSession.totalOrders || 0) + 1,
        });
      }

      setStatus('success');
      setParsedOrder(null);
      setInputText('');
      setTimeout(() => setStatus('idle'), 3000);
    } catch (error) {
      console.error("Confirm error:", error);
      setStatus('error');
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Session Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h3 className="text-3xl font-black text-gray-900 tracking-tight">Chế độ Livestream</h3>
          <p className="text-gray-500 font-medium">Quản lý phiên live và tạo đơn nhanh bằng AI.</p>
        </div>
        {!activeSession ? (
          <button
            onClick={() => setIsCreatingSession(true)}
            className="bg-orange-600 hover:bg-orange-700 text-white font-bold py-4 px-8 rounded-2xl transition-all shadow-lg hover:shadow-xl active:scale-95 flex items-center gap-2"
          >
            <Play className="w-6 h-6" />
            Bắt đầu phiên Live mới
          </button>
        ) : (
          <div className="flex items-center gap-4">
            <div className="bg-emerald-50 border border-emerald-100 px-6 py-3 rounded-2xl flex items-center gap-4">
              <div className="w-3 h-3 bg-emerald-500 rounded-full animate-ping" />
              <div>
                <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Đang Live</p>
                <p className="font-black text-emerald-900">{activeSession.title}</p>
              </div>
            </div>
            <button
              onClick={handleEndSession}
              className="bg-red-50 text-red-600 hover:bg-red-100 font-bold py-4 px-6 rounded-2xl transition-all border border-red-100 active:scale-95 flex items-center gap-2"
            >
              <Square className="w-5 h-5" />
              Kết thúc
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: Input & Parsing */}
        <div className="lg:col-span-2 space-y-8">
          <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-gray-100">
            <div className="flex items-center gap-4 mb-6">
              <div className="p-3 rounded-2xl bg-blue-50 text-blue-600">
                <Radio className="w-6 h-6" />
              </div>
              <h4 className="text-xl font-black text-gray-900">Nhập nội dung bình luận</h4>
            </div>

            <div className="space-y-4">
              <textarea
                rows={5}
                placeholder="Ví dụ: 0912345678 Chị Lan 2 bình trà 500k, 1 chén 50k"
                className="w-full p-6 bg-gray-50 border-none rounded-3xl focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-none text-lg font-bold leading-relaxed placeholder:text-gray-300"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
              />
              <button
                onClick={handleParse}
                disabled={isParsing || !inputText.trim()}
                className="w-full flex items-center justify-center gap-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-200 text-white font-black py-5 rounded-2xl transition-all shadow-lg hover:shadow-xl active:scale-95"
              >
                {isParsing ? <Loader2 className="w-6 h-6 animate-spin" /> : <Send className="w-6 h-6" />}
                Phân tích đơn hàng bằng AI
              </button>
            </div>
          </div>

          <AnimatePresence>
            {parsedOrder && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="bg-white p-8 rounded-[2.5rem] shadow-xl border-2 border-blue-100 relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 p-6">
                  <button onClick={() => setParsedOrder(null)} className="p-2 hover:bg-gray-100 rounded-full transition-all">
                    <X className="w-6 h-6 text-gray-400" />
                  </button>
                </div>

                <h4 className="text-xl font-black text-gray-900 mb-8 flex items-center gap-3">
                  <CheckCircle2 className="w-7 h-7 text-emerald-500" />
                  Kết quả phân tích
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                  <div className="space-y-6">
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600">
                        <User className="w-7 h-7" />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Khách hàng</p>
                        <p className="text-xl font-black text-gray-900">{parsedOrder.customerName || 'Chưa rõ tên'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600">
                        <Phone className="w-7 h-7" />
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Số điện thoại</p>
                        <p className="text-xl font-black text-gray-900">{parsedOrder.customerPhone}</p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gray-50 p-8 rounded-3xl space-y-4 border border-gray-100">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Sản phẩm phát hiện</p>
                    {parsedOrder.items.map((item: any, idx: number) => (
                      <div key={idx} className="flex justify-between items-center">
                        <div className="flex items-center gap-3">
                          <ShoppingBag className="w-5 h-5 text-gray-400" />
                          <span className="font-bold text-gray-700">{item.name} x{item.quantity}</span>
                        </div>
                        <span className="font-black text-gray-900">{item.price.toLocaleString('vi-VN')}đ</span>
                      </div>
                    ))}
                    <div className="pt-6 border-t border-gray-200 flex justify-between items-center">
                      <span className="font-black text-gray-900">Tổng cộng:</span>
                      <span className="text-2xl font-black text-blue-600">{parsedOrder.totalAmount.toLocaleString('vi-VN')}đ</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleConfirm}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black py-5 rounded-2xl transition-all shadow-lg hover:shadow-xl active:scale-95"
                >
                  Xác nhận & Lưu đơn hàng
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {status === 'success' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-emerald-50 border border-emerald-100 p-8 rounded-[2.5rem] flex items-center gap-6 text-emerald-700 shadow-sm"
            >
              <div className="w-14 h-14 bg-emerald-100 rounded-2xl flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <p className="font-black text-xl">Đã tạo đơn thành công!</p>
                <p className="font-medium opacity-80">Thông tin đã được cập nhật vào hệ thống và hồ sơ khách hàng.</p>
              </div>
            </motion.div>
          )}
        </div>

        {/* Right: Session Stats & History */}
        <div className="space-y-8">
          {activeSession && (
            <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-gray-100 space-y-6">
              <h4 className="text-lg font-black text-gray-900 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-blue-500" />
                Thống kê phiên Live
              </h4>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-6 bg-blue-50 rounded-3xl border border-blue-100">
                  <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest mb-1">Doanh thu</p>
                  <p className="text-xl font-black text-blue-900">{activeSession.totalRevenue.toLocaleString('vi-VN')}đ</p>
                </div>
                <div className="p-6 bg-purple-50 rounded-3xl border border-purple-100">
                  <p className="text-[10px] font-black text-purple-500 uppercase tracking-widest mb-1">Số đơn</p>
                  <p className="text-xl font-black text-purple-900">{activeSession.totalOrders}</p>
                </div>
              </div>
            </div>
          )}

          <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-6">
              <h4 className="text-lg font-black text-gray-900 flex items-center gap-2">
                <History className="w-5 h-5 text-gray-400" />
                Lịch sử phiên Live
              </h4>
            </div>
            <div className="space-y-4">
              {sessions.filter(s => s.status === 'Ended').slice(0, 5).map((session) => (
                <div key={session.id} className="p-4 bg-gray-50 rounded-2xl border border-gray-100 hover:border-blue-200 transition-all cursor-pointer group">
                  <div className="flex items-center justify-between mb-2">
                    <p className="font-bold text-gray-900 group-hover:text-blue-600 transition-colors">{session.title}</p>
                    <span className="text-[10px] font-black text-gray-400 uppercase">{new Date(session.date).toLocaleDateString('vi-VN')}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-gray-500 font-bold">
                    <span>{session.totalOrders} đơn hàng</span>
                    <span className="text-gray-900">{session.totalRevenue.toLocaleString('vi-VN')}đ</span>
                  </div>
                </div>
              ))}
              {sessions.filter(s => s.status === 'Ended').length === 0 && (
                <p className="text-center py-8 text-gray-400 font-medium italic">Chưa có lịch sử phiên live.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Create Session Modal */}
      <AnimatePresence>
        {isCreatingSession && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-md overflow-hidden"
            >
              <div className="p-8 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                <h4 className="text-2xl font-black text-gray-900">Phiên Live mới</h4>
                <button onClick={() => setIsCreatingSession(false)} className="p-2 hover:bg-gray-200 rounded-full transition-all">
                  <X className="w-6 h-6 text-gray-400" />
                </button>
              </div>
              <form onSubmit={handleCreateSession} className="p-8 space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-black text-gray-700 uppercase tracking-wider ml-1">Tên phiên Live</label>
                  <input
                    type="text"
                    required
                    placeholder="Ví dụ: Live Gốm Sứ Bát Tràng 03/04"
                    className="w-full px-6 py-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold"
                    value={sessionForm.title}
                    onChange={(e) => setSessionForm({ ...sessionForm, title: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-black text-gray-700 uppercase tracking-wider ml-1">Ghi chú (tùy chọn)</label>
                  <textarea
                    className="w-full px-6 py-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 font-bold resize-none"
                    rows={3}
                    value={sessionForm.notes}
                    onChange={(e) => setSessionForm({ ...sessionForm, notes: e.target.value })}
                  />
                </div>
                <button type="submit" className="w-full bg-orange-600 text-white font-black py-5 rounded-2xl shadow-lg hover:bg-orange-700 transition-all active:scale-95 flex items-center justify-center gap-2">
                  <Play className="w-6 h-6" />
                  Bắt đầu ngay
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
