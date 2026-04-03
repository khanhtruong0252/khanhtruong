import React, { useState, useEffect } from 'react';
import { auth, db } from './firebase';
import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut, User } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { CustomerManagement } from './components/CustomerManagement';
import { OrderManagement } from './components/OrderManagement';
import { InventoryManagement } from './components/InventoryManagement';
import { ShippingManagement } from './components/ShippingManagement';
import { LivestreamMode } from './components/LivestreamMode';
import { BankReconciliation } from './components/BankReconciliation';
import { UserManagement } from './components/UserManagement';
import { CritiqueSuggestions } from './components/CritiqueSuggestions';
import { Auth } from './components/Auth';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<'admin' | 'staff' | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
        if (userDoc.exists()) {
          setUserRole(userDoc.data().role);
        } else {
          // Check for Super Admin phone number or email
          const adminPhone = '+84901234567';
          const adminEmail = 'khanhtruong0252@gmail.com';
          const isSuperAdmin = currentUser.phoneNumber === adminPhone || currentUser.email === adminEmail;
          
          const newUser = {
            uid: currentUser.uid,
            name: currentUser.displayName || currentUser.phoneNumber || 'Người dùng mới',
            email: currentUser.email || '',
            phone: currentUser.phoneNumber || '',
            role: isSuperAdmin ? 'admin' : 'staff',
            createdAt: new Date().toISOString(),
          };
          await setDoc(doc(db, 'users', currentUser.uid), newUser);
          setUserRole(isSuperAdmin ? 'admin' : 'staff');
        }
        setUser(currentUser);
      } else {
        setUser(null);
        setUserRole(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full"
        />
      </div>
    );
  }

  if (!user) {
    return <Auth />;
  }

  return (
    <Layout activeTab={activeTab} setActiveTab={setActiveTab} userRole={userRole}>
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
          className="w-full"
        >
          {activeTab === 'dashboard' && <Dashboard userRole={userRole} />}
          {activeTab === 'customers' && <CustomerManagement setActiveTab={setActiveTab} />}
          {activeTab === 'orders' && <OrderManagement />}
          {activeTab === 'inventory' && <InventoryManagement userRole={userRole} />}
          {activeTab === 'shipping' && <ShippingManagement userRole={userRole} />}
          {activeTab === 'livestream' && <LivestreamMode />}
          {activeTab === 'bank' && userRole === 'admin' && <BankReconciliation />}
          {activeTab === 'users' && userRole === 'admin' && <UserManagement />}
          {activeTab === 'suggestions' && <CritiqueSuggestions />}
        </motion.div>
      </AnimatePresence>
    </Layout>
  );
}
