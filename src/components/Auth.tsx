import React, { useState } from 'react';
import { auth, db } from '../firebase';
import { signInWithPopup, GoogleAuthProvider, RecaptchaVerifier, signInWithPhoneNumber, ConfirmationResult } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { LogIn, Phone, ShieldCheck, ArrowRight, Loader2, User as UserIcon } from 'lucide-react';

export const Auth = () => {
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'method' | 'phone' | 'otp'>('method');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const setupRecaptcha = () => {
    if (!(window as any).recaptchaVerifier) {
      (window as any).recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
        size: 'invisible',
      });
    }
  };

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login error:", error);
      setError('Đăng nhập Google thất bại.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendOtp = async () => {
    if (!phone) return;
    setIsLoading(true);
    setError('');
    setupRecaptcha();
    const appVerifier = (window as any).recaptchaVerifier;

    try {
      // Format phone number to E.164
      let formattedPhone = phone;
      if (phone.startsWith('0')) {
        formattedPhone = '+84' + phone.substring(1);
      }
      
      const result = await signInWithPhoneNumber(auth, formattedPhone, appVerifier);
      setConfirmationResult(result);
      setStep('otp');
    } catch (error: any) {
      console.error("OTP error:", error);
      setError('Gửi mã OTP thất bại. Vui lòng thử lại.');
      if (error.code === 'auth/invalid-phone-number') setError('Số điện thoại không hợp lệ.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp || !confirmationResult) return;
    setIsLoading(true);
    setError('');
    try {
      const result = await confirmationResult.confirm(otp);
      const user = result.user;
      
      // Check if this is the designated admin phone number
      // User requested: "login qua zalo của admin là số mình chỉ định là admin"
      // We'll use a placeholder admin number here, e.g., +84901234567
      const adminPhone = '+84901234567'; 
      
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (!userDoc.exists()) {
        const isSuperAdmin = user.phoneNumber === adminPhone;
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          name: user.displayName || 'Người dùng Zalo/SĐT',
          email: user.email || '',
          phone: user.phoneNumber,
          role: isSuperAdmin ? 'admin' : 'staff',
          createdAt: new Date().toISOString(),
        });
      }
    } catch (error) {
      console.error("Verify OTP error:", error);
      setError('Mã OTP không chính xác.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
      <div id="recaptcha-container"></div>
      
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white p-10 rounded-[2.5rem] shadow-2xl max-w-md w-full text-center border border-white/20 backdrop-blur-sm relative overflow-hidden"
      >
        <div className="absolute top-0 left-0 w-full h-2 bg-blue-600" />
        
        <div className="w-24 h-24 bg-blue-600 rounded-3xl mx-auto mb-8 flex items-center justify-center shadow-2xl shadow-blue-200 rotate-3 hover:rotate-0 transition-transform duration-500">
          <UserIcon className="w-12 h-12 text-white" />
        </div>
        
        <h1 className="text-4xl font-black text-gray-900 mb-2 tracking-tight font-display">Gốm Việt</h1>
        <p className="text-gray-500 mb-10 leading-relaxed font-medium">
          Hệ thống quản lý xưởng gốm thông minh
        </p>

        <AnimatePresence mode="wait">
          {step === 'method' && (
            <motion.div
              key="method"
              initial={{ x: 20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -20, opacity: 0 }}
              className="space-y-4"
            >
              <button
                onClick={() => setStep('phone')}
                className="w-full flex items-center justify-center gap-3 bg-blue-600 hover:bg-blue-700 text-white font-bold py-4.5 px-6 rounded-2xl transition-all duration-300 shadow-lg hover:shadow-xl active:scale-95"
              >
                <Phone className="w-5 h-5" />
                Đăng nhập bằng Số điện thoại
              </button>
              
              <div className="flex items-center gap-4 my-6">
                <div className="flex-1 h-px bg-gray-100" />
                <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">Hoặc</span>
                <div className="flex-1 h-px bg-gray-100" />
              </div>

              <button
                onClick={handleGoogleLogin}
                className="w-full flex items-center justify-center gap-3 bg-white border-2 border-gray-100 hover:border-blue-200 text-gray-700 font-bold py-4 px-6 rounded-2xl transition-all duration-300 hover:bg-gray-50 active:scale-95"
              >
                <LogIn className="w-5 h-5 text-red-500" />
                Tiếp tục với Google
              </button>
            </motion.div>
          )}

          {step === 'phone' && (
            <motion.div
              key="phone"
              initial={{ x: 20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -20, opacity: 0 }}
              className="space-y-6"
            >
              <div className="text-left space-y-2">
                <label className="text-sm font-bold text-gray-700 ml-1">Số điện thoại</label>
                <div className="relative">
                  <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="tel"
                    placeholder="0901234567"
                    className="w-full pl-12 pr-4 py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all font-bold text-lg"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
              </div>
              
              {error && <p className="text-red-500 text-sm font-bold">{error}</p>}

              <button
                onClick={handleSendOtp}
                disabled={isLoading || !phone}
                className="w-full flex items-center justify-center gap-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white font-bold py-4.5 rounded-2xl transition-all shadow-lg active:scale-95"
              >
                {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ShieldCheck className="w-5 h-5" />}
                Gửi mã xác thực OTP
              </button>
              
              <button
                onClick={() => setStep('method')}
                className="text-sm font-bold text-gray-500 hover:text-blue-600 transition-colors"
              >
                Quay lại
              </button>
            </motion.div>
          )}

          {step === 'otp' && (
            <motion.div
              key="otp"
              initial={{ x: 20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -20, opacity: 0 }}
              className="space-y-6"
            >
              <div className="text-left space-y-2">
                <label className="text-sm font-bold text-gray-700 ml-1">Mã xác thực (6 số)</label>
                <input
                  type="text"
                  maxLength={6}
                  placeholder="123456"
                  className="w-full px-4 py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all font-bold text-center text-2xl tracking-[0.5em]"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                />
              </div>

              {error && <p className="text-red-500 text-sm font-bold">{error}</p>}

              <button
                onClick={handleVerifyOtp}
                disabled={isLoading || otp.length < 6}
                className="w-full flex items-center justify-center gap-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white font-bold py-4.5 rounded-2xl transition-all shadow-lg active:scale-95"
              >
                {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ArrowRight className="w-5 h-5" />}
                Xác nhận đăng nhập
              </button>

              <button
                onClick={() => setStep('phone')}
                className="text-sm font-bold text-gray-500 hover:text-blue-600 transition-colors"
              >
                Nhập lại số điện thoại
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
      
      <p className="mt-8 text-gray-400 text-xs font-bold uppercase tracking-widest">
        Bảo mật bởi Firebase Authentication
      </p>
    </div>
  );
};
