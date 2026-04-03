import React, { useState, useEffect } from 'react';
import { LayoutDashboard, Users, ShoppingCart, Radio, Landmark, LogOut, Menu, X, Settings, Lightbulb, UserCheck, Truck } from 'lucide-react';
import { auth } from '../firebase';
import { signOut } from 'firebase/auth';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  userRole: 'admin' | 'staff' | null;
}

export const Layout = ({ children, activeTab, setActiveTab, userRole }: LayoutProps) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth > 1024);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 1024);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 1024;
      setIsMobile(mobile);
      if (!mobile) setIsSidebarOpen(true);
      else setIsSidebarOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const menuItems = [
    { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard, roles: ['admin', 'staff'] },
    { id: 'customers', label: 'Khách hàng', icon: Users, roles: ['admin', 'staff'] },
    { id: 'orders', label: 'Đơn hàng', icon: ShoppingCart, roles: ['admin', 'staff'] },
    { id: 'inventory', label: 'Kho hàng', icon: Settings, roles: ['admin', 'staff'] },
    { id: 'shipping', label: 'Vận chuyển', icon: Truck, roles: ['admin', 'staff'] },
    { id: 'livestream', label: 'Livestream', icon: Radio, roles: ['admin', 'staff'] },
    { id: 'bank', label: 'Ngân hàng', icon: Landmark, roles: ['admin'] },
    { id: 'users', label: 'Nhân sự', icon: UserCheck, roles: ['admin'] },
    { id: 'suggestions', label: 'Đề xuất', icon: Lightbulb, roles: ['admin', 'staff'] },
  ];

  const handleLogout = () => signOut(auth);

  const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

  return (
    <div className="flex h-screen bg-[#f8fafc] overflow-hidden font-sans">
      {/* Mobile Overlay */}
      <AnimatePresence>
        {isMobile && isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside
        initial={false}
        animate={{ 
          width: isSidebarOpen ? 280 : (isMobile ? 0 : 80),
          x: isMobile && !isSidebarOpen ? -280 : 0
        }}
        className={cn(
          "bg-white border-r border-gray-200 flex flex-col shadow-sm z-50 relative h-full transition-all duration-300 ease-in-out",
          isMobile && "fixed left-0 top-0"
        )}
      >
        <div className="p-6 flex items-center justify-between">
          {(isSidebarOpen || !isMobile) && (
            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-2xl font-black text-blue-600 tracking-tighter font-display"
            >
              Gốm Việt
            </motion.span>
          )}
          {!isMobile && (
            <button
              onClick={toggleSidebar}
              className="p-2 hover:bg-gray-100 rounded-xl transition-colors text-gray-500"
            >
              {isSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          )}
        </div>

        <nav className="flex-1 px-4 space-y-2 mt-4 overflow-y-auto">
          {menuItems.map((item) => {
            if (!item.roles.includes(userRole || '')) return null;
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  if (isMobile) setIsSidebarOpen(false);
                }}
                className={cn(
                  "w-full flex items-center gap-4 px-4 py-4 rounded-2xl transition-all duration-200 group relative",
                  isActive
                    ? "bg-blue-600 text-white shadow-lg shadow-blue-100 font-bold"
                    : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"
                )}
              >
                <Icon className={cn("w-5 h-5", isActive ? "text-white" : "text-gray-400 group-hover:text-gray-600")} />
                {(isSidebarOpen || isMobile) && (
                  <motion.span
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="whitespace-nowrap"
                  >
                    {item.label}
                  </motion.span>
                )}
                {isActive && !isMobile && !isSidebarOpen && (
                  <motion.div
                    layoutId="activeTab"
                    className="absolute left-0 w-1 h-6 bg-blue-600 rounded-r-full"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-gray-100">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-4 px-4 py-4 rounded-2xl text-red-500 hover:bg-red-50 transition-all duration-200 group font-bold"
          >
            <LogOut className="w-5 h-5" />
            {(isSidebarOpen || isMobile) && <span>Đăng xuất</span>}
          </button>
        </div>
      </motion.aside>

      {/* Mobile Bottom Nav */}
      {isMobile && (
        <div className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-md border-t border-gray-200 z-40 px-4 py-2 flex items-center justify-around pb-safe">
          {menuItems.slice(0, 4).map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={cn(
                  "flex flex-col items-center gap-1 p-2 rounded-2xl transition-all",
                  isActive ? "text-blue-600" : "text-gray-400"
                )}
              >
                <div className={cn(
                  "p-2 rounded-xl transition-all",
                  isActive ? "bg-blue-50" : ""
                )}>
                  <Icon className="w-6 h-6" />
                </div>
                <span className="text-[10px] font-black uppercase tracking-tighter">{item.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Content */}
      <main className={cn(
        "flex-1 overflow-y-auto relative bg-[#f8fafc] flex flex-col h-full",
        isMobile && "pb-20"
      )}>
        <header className="bg-white/80 backdrop-blur-md border-b border-gray-200 sticky top-0 z-30 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            {isMobile && (
              <button
                onClick={toggleSidebar}
                className="p-2 hover:bg-gray-100 rounded-xl transition-colors text-gray-500"
              >
                <Menu className="w-6 h-6" />
              </button>
            )}
            <h2 className="text-xl font-bold text-gray-900 capitalize font-display">
              {menuItems.find(m => m.id === activeTab)?.label}
            </h2>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-bold text-gray-900">{auth.currentUser?.displayName || 'Người dùng'}</p>
              <p className="text-[10px] text-blue-600 uppercase tracking-widest font-black bg-blue-50 px-2 py-0.5 rounded-lg border border-blue-100">
                {userRole === 'admin' ? 'Quản trị viên' : 'Nhân viên'}
              </p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold border-2 border-white shadow-lg rotate-3">
              {(auth.currentUser?.displayName || auth.currentUser?.phoneNumber || 'U').charAt(0)}
            </div>
          </div>
        </header>

        <div className="flex-1 p-4 md:p-8 max-w-7xl mx-auto w-full">
          {children}
        </div>
      </main>
    </div>
  );
};
