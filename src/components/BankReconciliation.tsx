import React, { useState } from 'react';
import { db } from '../firebase';
import { collection, getDocs, updateDoc, doc, addDoc, getDoc } from 'firebase/firestore';
import { Landmark, Upload, FileText, CheckCircle2, AlertCircle, Link as LinkIcon, ArrowRight, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import Papa from 'papaparse';
import { Order, Payment, BankTransaction } from '../types';

export const BankReconciliation = () => {
  const [isUploading, setIsUploading] = useState(false);
  const [matchingResults, setMatchingResults] = useState<any[]>([]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const parsed = results.data.map((row: any) => ({
          id: Math.random().toString(36).substr(2, 9),
          date: row['Ngày'] || row['Date'] || new Date().toISOString(),
          amount: parseFloat(row['Số tiền'] || row['Amount'] || '0'),
          description: row['Nội dung'] || row['Description'] || '',
          senderName: row['Người gửi'] || row['Sender'] || '',
          isMatched: false,
          createdAt: new Date().toISOString(),
        }));
        setIsUploading(false);
        await autoMatch(parsed);
      },
    });
  };

  const autoMatch = async (newTransactions: any[]) => {
    const ordersSnap = await getDocs(collection(db, 'orders'));
    const orders = ordersSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order));
    
    const matched = newTransactions.map(tx => {
      const match = orders.find(o => 
        o.totalAmount === tx.amount || 
        tx.description.toLowerCase().includes(o.orderCode.toLowerCase())
      );
      return { ...tx, matchedOrder: match };
    });
    
    setMatchingResults(matched);
  };

  const confirmMatch = async (tx: any) => {
    if (!tx.matchedOrder) return;
    const now = new Date().toISOString();
    
    try {
      // 1. Create payment record
      await addDoc(collection(db, 'payments'), {
        id: Math.random().toString(36).substr(2, 9),
        orderCode: tx.matchedOrder.orderCode,
        amount: tx.amount,
        method: 'Bank Transfer',
        transactionId: tx.id,
        staffId: 'system',
        createdAt: now,
      } as Payment);

      // 2. Update order
      const newDeposit = (tx.matchedOrder.depositAmount || 0) + tx.amount;
      await updateDoc(doc(db, 'orders', tx.matchedOrder.id), {
        depositAmount: newDeposit,
        paymentStatus: newDeposit >= tx.matchedOrder.totalAmount ? 'Paid' : 'Partial'
      });

      // 3. Update customer stats
      if (tx.matchedOrder.customerPhone) {
        const customerRef = doc(db, 'customers', tx.matchedOrder.customerPhone);
        const customerSnap = await getDoc(customerRef);
        
        if (customerSnap.exists()) {
          const customerData = customerSnap.data();
          const interaction = {
            type: 'Payment' as const,
            content: `Thanh toán ${tx.amount.toLocaleString('vi-VN')}đ cho đơn ${tx.matchedOrder.orderCode} qua chuyển khoản`,
            date: now,
            staffId: 'system'
          };

          await updateDoc(customerRef, {
            totalPaid: (customerData.totalPaid || 0) + tx.amount,
            outstandingDebt: (customerData.outstandingDebt || 0) - tx.amount,
            interactionLog: [...(customerData.interactionLog || []), interaction]
          });
        }
      }

      setMatchingResults(prev => prev.map(item => 
        item.id === tx.id ? { ...item, isMatched: true } : item
      ));

    } catch (error) {
      console.error("Match confirmation error:", error);
    }
  };

  return (
    <div className="space-y-8">
      <div className="bg-white p-10 rounded-3xl shadow-sm border border-gray-100 text-center">
        <div className="w-20 h-20 bg-blue-50 rounded-3xl mx-auto mb-6 flex items-center justify-center text-blue-600">
          {isUploading ? <Loader2 className="w-10 h-10 animate-spin" /> : <Upload className="w-10 h-10" />}
        </div>
        <h3 className="text-2xl font-bold text-gray-900 mb-2">Đối soát ngân hàng</h3>
        <p className="text-gray-500 mb-8 max-w-md mx-auto text-lg">
          Tải lên tệp CSV sao kê ngân hàng để tự động khớp với các đơn hàng hiện có.
        </p>
        <label className="inline-flex items-center gap-3 bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 px-8 rounded-2xl transition-all shadow-lg hover:shadow-xl cursor-pointer active:scale-95">
          <FileText className="w-5 h-5" />
          Chọn tệp CSV
          <input type="file" accept=".csv" className="hidden" onChange={handleFileUpload} />
        </label>
      </div>

      {matchingResults.length > 0 && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h4 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <CheckCircle2 className="w-6 h-6 text-emerald-500" />
              Kết quả đối soát ({matchingResults.length} giao dịch)
            </h4>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {matchingResults.map((tx) => (
              <motion.div
                layout
                key={tx.id}
                className={cn(
                  "bg-white p-6 rounded-3xl shadow-sm border flex flex-col md:flex-row items-center justify-between gap-6 transition-all",
                  tx.isMatched ? "border-emerald-100 bg-emerald-50/30" : "border-gray-100"
                )}
              >
                <div className="flex-1 flex items-center gap-6">
                  <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center text-gray-400">
                    <Landmark className="w-7 h-7" />
                  </div>
                  <div>
                    <p className="text-xl font-bold text-gray-900">{tx.amount.toLocaleString('vi-VN')}đ</p>
                    <p className="text-sm text-gray-500 line-clamp-1 font-medium">{tx.description}</p>
                    <p className="text-xs text-gray-400 mt-1 uppercase tracking-wider font-bold">{tx.senderName} • {tx.date}</p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  {tx.matchedOrder ? (
                    <>
                      <ArrowRight className="w-5 h-5 text-gray-300 hidden md:block" />
                      <div className="bg-blue-50 px-6 py-4 rounded-2xl border border-blue-100 flex items-center gap-6">
                        <div>
                          <p className="text-[10px] font-bold text-blue-400 uppercase tracking-widest mb-1">Đơn hàng gợi ý</p>
                          <p className="font-bold text-blue-700 text-lg">{tx.matchedOrder.orderCode}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] font-bold text-blue-400 uppercase tracking-widest mb-1">Tổng tiền</p>
                          <p className="font-bold text-blue-700 text-lg">{tx.matchedOrder.totalAmount.toLocaleString('vi-VN')}đ</p>
                        </div>
                      </div>
                      {!tx.isMatched && (
                        <button
                          onClick={() => confirmMatch(tx)}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-4 px-8 rounded-2xl transition-all shadow-lg active:scale-95 flex items-center gap-2"
                        >
                          <LinkIcon className="w-5 h-5" />
                          Khớp đơn
                        </button>
                      )}
                    </>
                  ) : (
                    <div className="flex items-center gap-2 text-amber-500 bg-amber-50 px-6 py-3 rounded-2xl text-sm font-bold border border-amber-100">
                      <AlertCircle className="w-5 h-5" />
                      Không tìm thấy đơn khớp
                    </div>
                  )}
                  {tx.isMatched && (
                    <div className="flex items-center gap-3 text-emerald-600 font-bold bg-emerald-50 px-6 py-3 rounded-2xl border border-emerald-100">
                      <CheckCircle2 className="w-6 h-6" />
                      Đã khớp thành công
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}
