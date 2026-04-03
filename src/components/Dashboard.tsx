import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, getDocs, orderBy, limit, where } from 'firebase/firestore';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, AreaChart, Area, LineChart, Line 
} from 'recharts';
import { 
  DollarSign, ShoppingBag, Users, TrendingUp, ArrowUpRight, ArrowDownRight, 
  AlertTriangle, Clock, CheckCircle2, CreditCard, Calendar
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format, subDays, isBefore, parseISO } from 'date-fns';
import { vi } from 'date-fns/locale';

interface DashboardProps {
  userRole: 'admin' | 'staff' | null;
}

export const Dashboard = ({ userRole }: DashboardProps) => {
  const [stats, setStats] = useState({
    revenue: 0,
    orders: 0,
    customers: 0,
    outstanding: 0,
  });
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [categoryData, setCategoryData] = useState<any[]>([]);
  const [customerTypeData, setCustomerTypeData] = useState<any[]>([]);
  const [monthlyData, setMonthlyData] = useState<any[]>([]);
  const [weeklyOrderData, setWeeklyOrderData] = useState<any[]>([]);
  const [topProducts, setTopProducts] = useState<any[]>([]);
  const [paymentStatusData, setPaymentStatusData] = useState<any[]>([]);
  const [overdueOrders, setOverdueOrders] = useState<any[]>([]);
  const [revenueTrend, setRevenueTrend] = useState<any[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      const ordersSnap = await getDocs(collection(db, 'orders'));
      const customersSnap = await getDocs(collection(db, 'customers'));
      const productsSnap = await getDocs(collection(db, 'products'));
      
      let totalRevenue = 0;
      let totalOutstanding = 0;
      const orders: any[] = [];
      const productSales: { [key: string]: { name: string, total: number, count: number } } = {};
      const categorySales: { [key: string]: number } = {};
      const customerTypeSales: { [key: string]: number } = { 'Wholesale': 0, 'Livestream': 0, 'Retail': 0 };
      
      const productMap: { [key: string]: any } = {};
      productsSnap.forEach(doc => {
        productMap[doc.data().name] = doc.data();
      });

      const customerMap: { [key: string]: string } = {};
      customersSnap.forEach(doc => {
        const data = doc.data();
        customerMap[data.phone] = data.type;
      });

      const paymentStatusCounts = {
        'Paid': 0,
        'Partial': 0,
        'Pending': 0
      };

      const now = new Date();
      const currentYear = now.getFullYear();
      const sevenDaysAgo = subDays(now, 7);
      const overdue: any[] = [];

      // Monthly aggregation
      const monthlyStats: { [key: string]: { month: string, revenue: number, profit: number } } = {};
      for (let i = 0; i < 12; i++) {
        const monthName = format(new Date(currentYear, i, 1), 'MMM', { locale: vi });
        monthlyStats[i] = { month: monthName, revenue: 0, profit: 0 };
      }

      // Weekly aggregation (last 8 weeks)
      const weeklyStats: { [key: string]: { week: string, new: number, completed: number } } = {};
      for (let i = 0; i < 8; i++) {
        const d = subDays(now, i * 7);
        const weekLabel = `Tuần ${format(d, 'w')}`;
        weeklyStats[format(d, 'yyyy-w')] = { week: weekLabel, new: 0, completed: 0 };
      }

      ordersSnap.forEach(doc => {
        const data = doc.data();
        const orderDate = parseISO(data.createdAt);
        totalRevenue += data.totalAmount;
        const paidAmount = (data.paymentStatus === 'Paid' ? data.totalAmount : (data.depositAmount || 0));
        totalOutstanding += (data.totalAmount - paidAmount);
        orders.push({ id: doc.id, ...data });

        // Customer type revenue
        const cType = customerMap[data.customerPhone] || 'Retail';
        customerTypeSales[cType] = (customerTypeSales[cType] || 0) + data.totalAmount;

        // Monthly revenue & profit
        if (orderDate.getFullYear() === currentYear) {
          const monthIdx = orderDate.getMonth();
          monthlyStats[monthIdx].revenue += data.totalAmount;
          
          let orderCost = 0;
          data.items.forEach((item: any) => {
            const prod = productMap[item.name];
            if (prod) orderCost += (prod.costPrice * item.quantity);
          });
          monthlyStats[monthIdx].profit += (data.totalAmount - orderCost);
        }

        // Weekly order status
        const weekKey = format(orderDate, 'yyyy-w');
        if (weeklyStats[weekKey]) {
          if (data.orderStatus === 'New') weeklyStats[weekKey].new++;
          if (data.orderStatus === 'Completed') weeklyStats[weekKey].completed++;
        }

        // Payment status counts
        if (data.paymentStatus in paymentStatusCounts) {
          paymentStatusCounts[data.paymentStatus as keyof typeof paymentStatusCounts]++;
        }

        // Overdue check (Pending/Partial and > 7 days old)
        if (data.paymentStatus !== 'Paid' && isBefore(orderDate, sevenDaysAgo)) {
          overdue.push({ id: doc.id, ...data });
        }

        // Calculate product and category sales
        if (data.items && Array.isArray(data.items)) {
          data.items.forEach((item: any) => {
            const productName = item.name || 'Unknown';
            if (!productSales[productName]) {
              productSales[productName] = { name: productName, total: 0, count: 0 };
            }
            productSales[productName].total += (item.price * item.quantity);
            productSales[productName].count += item.quantity;
          });
        }
      });

      // Map categories from products
      const productToCategory: { [key: string]: string } = {};
      Object.values(productMap).forEach(p => {
        productToCategory[p.name] = p.category || 'Khác';
      });

      Object.keys(productSales).forEach(name => {
        const cat = productToCategory[name] || 'Khác';
        categorySales[cat] = (categorySales[cat] || 0) + productSales[name].total;
      });

      setStats({
        revenue: totalRevenue,
        orders: ordersSnap.size,
        customers: customersSnap.size,
        outstanding: totalOutstanding,
      });

      setRecentOrders(orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5));
      setOverdueOrders(overdue.sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(0, 5));
      
      setCategoryData(Object.entries(categorySales).map(([name, value]) => ({ name, value })));
      setCustomerTypeData(Object.entries(customerTypeSales).map(([name, value]) => ({ name, value })));
      setMonthlyData(Object.values(monthlyStats));
      setWeeklyOrderData(Object.values(weeklyStats).reverse());
      setTopProducts(Object.values(productSales).sort((a, b) => b.total - a.total).slice(0, 5));
      
      setPaymentStatusData([
        { name: 'Đã thanh toán', value: paymentStatusCounts.Paid, color: '#16a34a' },
        { name: 'Thanh toán một phần', value: paymentStatusCounts.Partial, color: '#eab308' },
        { name: 'Chưa thanh toán', value: paymentStatusCounts.Pending, color: '#dc2626' },
      ].filter(d => d.value > 0));

      // Group revenue by day for the last 14 days for trend
      const last14Days = [...Array(14)].map((_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - i);
        return d.toISOString().split('T')[0];
      }).reverse();

      const dailyTrend = last14Days.map(date => {
        const dayOrders = orders.filter(o => o.createdAt.startsWith(date));
        const total = dayOrders.reduce((sum, o) => sum + o.totalAmount, 0);
        return { 
          date: format(parseISO(date), 'dd/MM'),
          value: total 
        };
      });

      setRevenueTrend(dailyTrend);
    };

    fetchData();
  }, []);

  const COLORS = ['#2563eb', '#7c3aed', '#db2777', '#ea580c', '#16a34a'];

  const StatCard = ({ title, value, icon: Icon, color, trend }: any) => (
    <motion.div
      whileHover={{ y: -5 }}
      className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex flex-col gap-4"
    >
      <div className="flex items-center justify-between">
        <div className={cn("p-3 rounded-2xl", color)}>
          <Icon className="w-6 h-6 text-white" />
        </div>
        {trend && (
          <div className={cn("flex items-center gap-1 text-sm font-bold", trend > 0 ? "text-emerald-500" : "text-rose-500")}>
            {trend > 0 ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
            {Math.abs(trend)}%
          </div>
        )}
      </div>
      <div>
        <p className="text-sm font-medium text-gray-500 uppercase tracking-wider">{title}</p>
        <h3 className="text-2xl font-bold text-gray-900 mt-1">
          {typeof value === 'number' ? value.toLocaleString('vi-VN') : value}
        </h3>
      </div>
    </motion.div>
  );

  return (
    <div className="space-y-8">
      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="Doanh thu" value={`${stats.revenue}đ`} icon={DollarSign} color="bg-blue-600" trend={12} />
        <StatCard title="Đơn hàng" value={stats.orders} icon={ShoppingBag} color="bg-indigo-600" trend={8} />
        <StatCard title="Khách hàng" value={stats.customers} icon={Users} color="bg-emerald-600" trend={5} />
        <StatCard title="Công nợ" value={`${stats.outstanding}đ`} icon={TrendingUp} color="bg-rose-600" trend={-2} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Revenue Trend Chart */}
        <div className="lg:col-span-2 bg-white p-8 rounded-[2.5rem] shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-xl font-black text-gray-900">Xu hướng doanh thu</h3>
              <p className="text-sm text-gray-500 font-bold">Thống kê 14 ngày gần nhất</p>
            </div>
            <div className="flex items-center gap-2 bg-gray-50 p-1 rounded-xl">
              <button className="px-4 py-2 text-xs font-black bg-white text-blue-600 rounded-lg shadow-sm">14 Ngày</button>
              <button className="px-4 py-2 text-xs font-black text-gray-400">30 Ngày</button>
            </div>
          </div>
          <div className="h-[350px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueTrend}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 700 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 700 }} tickFormatter={(value) => `${(value / 1000000).toFixed(1)}M`} />
                <Tooltip
                  contentStyle={{ borderRadius: '24px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', fontWeight: 700 }}
                  formatter={(value: any) => [value.toLocaleString('vi-VN') + 'đ', 'Doanh thu']}
                />
                <Area type="monotone" dataKey="value" stroke="#2563eb" strokeWidth={4} fillOpacity={1} fill="url(#colorRevenue)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Payment Reconciliation */}
        <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-gray-100">
          <h3 className="text-xl font-black text-gray-900 mb-2">Đối chiếu thanh toán</h3>
          <p className="text-sm text-gray-500 font-bold mb-8">Trạng thái các đơn hàng</p>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={paymentStatusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={8}
                  dataKey="value"
                >
                  {paymentStatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontWeight: 700 }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-6 space-y-4">
            {paymentStatusData.map((item) => (
              <div key={item.name} className="flex items-center justify-between p-3 rounded-2xl bg-gray-50/50">
                <div className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-sm font-bold text-gray-600">{item.name}</span>
                </div>
                <div className="text-right">
                  <span className="text-sm font-black text-gray-900">{item.value} đơn</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Alerts and Overdue Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Overdue Alerts */}
        <div className="lg:col-span-1 bg-white p-8 rounded-[2.5rem] shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xl font-black text-gray-900 flex items-center gap-2">
              <AlertTriangle className="w-6 h-6 text-rose-500" />
              Cảnh báo quá hạn
            </h3>
            <span className="bg-rose-50 text-rose-600 text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-wider">
              {overdueOrders.length} Đơn
            </span>
          </div>
          <div className="space-y-4">
            {overdueOrders.map((order) => (
              <div key={order.id} className="p-4 rounded-2xl bg-rose-50/30 border border-rose-100 group hover:bg-rose-50 transition-all">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <p className="font-black text-gray-900">{order.orderCode}</p>
                    <p className="text-xs text-gray-500 font-bold flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Tạo ngày: {format(parseISO(order.createdAt), 'dd/MM/yyyy')}
                    </p>
                  </div>
                  <p className="font-black text-rose-600">{(order.totalAmount - (order.depositAmount || 0)).toLocaleString('vi-VN')}đ</p>
                </div>
                <div className="flex items-center justify-between mt-4">
                  <span className="text-[10px] font-black text-rose-500 uppercase tracking-widest">Nợ quá hạn</span>
                  <button className="text-xs font-black text-blue-600 hover:underline">Nhắc nợ</button>
                </div>
              </div>
            ))}
            {overdueOrders.length === 0 && (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                </div>
                <p className="text-gray-400 font-medium italic">Không có đơn hàng quá hạn.</p>
              </div>
            )}
          </div>
        </div>

        {/* Top Products (Moved/Redesigned) */}
        <div className="lg:col-span-1 bg-white p-8 rounded-[2.5rem] shadow-sm border border-gray-100">
          <h3 className="text-xl font-black text-gray-900 mb-8 flex items-center gap-2">
            <TrendingUp className="w-6 h-6 text-indigo-500" />
            Sản phẩm bán chạy
          </h3>
          <div className="space-y-6">
            {topProducts.map((product, idx) => (
              <div key={product.name} className="flex items-center justify-between p-4 rounded-2xl hover:bg-gray-50 transition-all">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600 font-black text-sm">
                    #{idx + 1}
                  </div>
                  <div>
                    <p className="font-black text-gray-900 line-clamp-1">{product.name}</p>
                    <p className="text-xs text-gray-500 font-bold">{product.count} sản phẩm</p>
                  </div>
                </div>
                <p className="font-black text-gray-900">{product.total.toLocaleString('vi-VN')}đ</p>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Orders (Moved/Redesigned) */}
        <div className="lg:col-span-1 bg-white p-8 rounded-[2.5rem] shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xl font-black text-gray-900">Đơn hàng mới</h3>
            <button className="text-xs font-black text-blue-600 hover:underline">Tất cả</button>
          </div>
          <div className="space-y-4">
            {recentOrders.map((order) => (
              <div key={order.id} className="flex items-center justify-between p-4 rounded-2xl border border-gray-50 hover:border-blue-100 transition-all">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-black text-gray-900 text-sm">{order.orderCode}</p>
                    <p className="text-[10px] text-gray-400 font-black uppercase tracking-tighter">{order.paymentStatus}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-black text-gray-900 text-sm">{order.totalAmount.toLocaleString('vi-VN')}đ</p>
                  <p className="text-[10px] font-bold text-gray-400">{format(parseISO(order.createdAt), 'dd/MM')}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Monthly Revenue & Profit and Customer Type Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Monthly Revenue & Profit Chart */}
        <div className="lg:col-span-2 bg-white p-8 rounded-[2.5rem] shadow-sm border border-gray-100">
          <h3 className="text-xl font-black text-gray-900 mb-8">Doanh thu & Lợi nhuận gộp theo tháng</h3>
          <div className="h-[350px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 700 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 700 }} tickFormatter={(value) => `${(value / 1000000).toFixed(1)}M`} />
                <Tooltip
                  contentStyle={{ borderRadius: '24px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', fontWeight: 700 }}
                  formatter={(value: any) => [value.toLocaleString('vi-VN') + 'đ']}
                />
                <Bar dataKey="revenue" name="Doanh thu" fill="#2563eb" radius={[6, 6, 0, 0]} />
                <Bar dataKey="profit" name="Lợi nhuận" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Customer Type Distribution */}
        <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-gray-100">
          <h3 className="text-xl font-black text-gray-900 mb-2">Loại khách hàng</h3>
          <p className="text-sm text-gray-500 font-bold mb-8">Tỷ lệ doanh thu theo phân khúc</p>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={customerTypeData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={8}
                  dataKey="value"
                >
                  {customerTypeData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontWeight: 700 }}
                  formatter={(value: any) => [value.toLocaleString('vi-VN') + 'đ']}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-6 space-y-4">
            {customerTypeData.map((item, index) => (
              <div key={item.name} className="flex items-center justify-between p-3 rounded-2xl bg-gray-50/50">
                <div className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                  <span className="text-sm font-bold text-gray-600">{item.name}</span>
                </div>
                <span className="text-sm font-black text-gray-900">{item.value.toLocaleString('vi-VN')}đ</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Weekly Order Trends */}
      <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-gray-100">
        <h3 className="text-xl font-black text-gray-900 mb-8">Xu hướng đơn hàng theo tuần</h3>
        <div className="h-[350px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={weeklyOrderData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="week" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 700 }} dy={10} />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 700 }} />
              <Tooltip
                contentStyle={{ borderRadius: '24px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', fontWeight: 700 }}
              />
              <Line type="monotone" dataKey="new" name="Đơn mới" stroke="#2563eb" strokeWidth={4} dot={{ r: 6, fill: '#2563eb', strokeWidth: 2, stroke: '#fff' }} />
              <Line type="monotone" dataKey="completed" name="Hoàn thành" stroke="#10b981" strokeWidth={4} dot={{ r: 6, fill: '#10b981', strokeWidth: 2, stroke: '#fff' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Category Distribution (Moved to bottom or separate section if needed) */}
      <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-gray-100">
        <h3 className="text-xl font-black text-gray-900 mb-8">Phân bổ doanh thu theo danh mục</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {categoryData.map((item, index) => (
            <div key={item.name} className="p-6 rounded-3xl bg-gray-50/50 border border-gray-100 flex flex-col items-center text-center">
              <div className="w-3 h-3 rounded-full mb-3" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
              <p className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1">{item.name}</p>
              <p className="text-lg font-black text-gray-900">{item.value.toLocaleString('vi-VN')}đ</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}
