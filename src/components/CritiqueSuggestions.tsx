import React from 'react';
import { Lightbulb, CheckCircle2, TrendingUp, Smartphone, Zap, Package, MessageSquare, PieChart } from 'lucide-react';
import { motion } from 'motion/react';

export const CritiqueSuggestions = () => {
  const suggestions = [
    {
      title: "Quản lý kho hàng (Inventory)",
      description: "Hiện tại web chỉ quản lý đơn. Cần thêm quản lý số lượng tồn kho của từng loại bình, chén để tự động trừ kho khi có đơn.",
      icon: Package,
      color: "text-blue-600",
      bg: "bg-blue-50"
    },
    {
      title: "Tích hợp vận chuyển",
      description: "Kết nối API với GHTK/GHN để đẩy đơn vận chuyển trực tiếp từ web, không cần nhập tay lại trên app giao hàng.",
      icon: Zap,
      color: "text-orange-600",
      bg: "bg-orange-50"
    },
    {
      title: "Zalo OA & Chăm sóc khách hàng",
      description: "Tự động gửi tin nhắn Zalo thông báo khi đơn hàng được tạo hoặc đã giao thành công để tăng uy tín.",
      icon: MessageSquare,
      color: "text-blue-500",
      bg: "bg-blue-50"
    },
    {
      title: "Báo cáo doanh thu & Lợi nhuận",
      description: "Thêm biểu đồ phân tích doanh thu theo ngày/tháng, tính toán lợi nhuận sau khi trừ chi phí sản xuất.",
      icon: PieChart,
      color: "text-emerald-600",
      bg: "bg-emerald-50"
    }
  ];

  const mobileOptimizations = [
    "Sử dụng Bottom Navigation thay vì Sidebar trên mobile để dễ thao tác một tay.",
    "Tối ưu hóa các bảng dữ liệu thành dạng Card để hiển thị tốt trên màn hình dọc.",
    "Thêm tính năng quét mã QR trên phiếu gửi hàng để tìm đơn nhanh.",
    "Chế độ Offline: Lưu dữ liệu tạm thời khi mạng yếu tại xưởng."
  ];

  return (
    <div className="space-y-10 max-w-5xl mx-auto py-8">
      <div className="text-center space-y-4">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-50 text-blue-600 font-bold text-sm uppercase tracking-wider">
          <Lightbulb className="w-4 h-4" />
          Phản biện & Đề xuất nâng cấp
        </div>
        <h2 className="text-4xl font-black text-gray-900 font-display">Để hệ thống hoàn thiện hơn</h2>
        <p className="text-gray-500 max-w-2xl mx-auto text-lg">
          Dưới đây là những tính năng quan trọng cần bổ sung để tối ưu hóa quy trình vận hành cho xưởng gốm của bạn.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {suggestions.map((item, idx) => (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: idx * 0.1 }}
            key={idx}
            className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-gray-100 hover:shadow-xl hover:border-blue-100 transition-all group"
          >
            <div className={`w-14 h-14 ${item.bg} ${item.color} rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform`}>
              <item.icon className="w-7 h-7" />
            </div>
            <h4 className="text-xl font-bold text-gray-900 mb-3">{item.title}</h4>
            <p className="text-gray-500 leading-relaxed font-medium">{item.description}</p>
          </motion.div>
        ))}
      </div>

      <div className="bg-gray-900 p-10 rounded-[3rem] text-white overflow-hidden relative">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-600/20 blur-[100px] -mr-32 -mt-32" />
        <div className="relative z-10">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center">
              <Smartphone className="w-6 h-6 text-blue-400" />
            </div>
            <h3 className="text-2xl font-bold font-display">Tối ưu UI/UX Mobile</h3>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {mobileOptimizations.map((text, idx) => (
              <div key={idx} className="flex items-start gap-4 bg-white/5 p-6 rounded-2xl border border-white/10">
                <CheckCircle2 className="w-5 h-5 text-blue-400 shrink-0 mt-1" />
                <p className="text-gray-300 font-medium">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
