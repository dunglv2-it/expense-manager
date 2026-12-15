import type { Category, Wallet } from './db';

export const DEFAULT_WALLETS: Wallet[] = [
  { name: 'Tiền mặt', kind: 'cash', icon: '💵', color: '#22c55e', initialBalance: 0, order: 1 },
  { name: 'Techcombank', kind: 'bank', icon: '🏦', color: '#ef4444', initialBalance: 0, order: 2 },
  { name: 'VPBank', kind: 'bank', icon: '🏦', color: '#10b981', initialBalance: 0, order: 3 },
  { name: 'BIDV', kind: 'bank', icon: '🏦', color: '#0ea5e9', initialBalance: 0, order: 4 },
];

// Keywords are matched without diacritics, lower case.
const E = (name: string, icon: string, color: string, keywords: string, order: number): Category =>
  ({ name, type: 'expense', icon, color, keywords, order });
const I = (name: string, icon: string, color: string, keywords: string, order: number): Category =>
  ({ name, type: 'income', icon, color, keywords, order });

export const DEFAULT_CATEGORIES: Category[] = [
  E('Ăn uống', '🍜', '#f97316', 'an,com,pho,bun,cafe,ca phe,tra sua,nha hang,quan,highlands,starbucks,grabfood,shopeefood,banh,an sang,an trua,an toi', 1),
  E('Đi chợ / Siêu thị', '🛒', '#eab308', 'cho,sieu thi,winmart,coopmart,bach hoa xanh,lotte,aeon,go!,thuc pham,rau', 2),
  E('Di chuyển', '🚗', '#3b82f6', 'grab,be,xanh sm,taxi,xang,petrolimex,gui xe,ve xe,cau duong,vetc,epass,bao duong xe', 3),
  E('Hoá đơn & Tiện ích', '💡', '#06b6d4', 'dien,evn,nuoc,internet,wifi,fpt,viettel,vnpt,cuoc,dien thoai,nap tien,truyen hinh', 4),
  E('Nhà cửa', '🏠', '#8b5cf6', 'tien nha,thue nha,phong tro,chung cu,phi quan ly,sua nha,noi that', 5),
  E('Mua sắm', '🛍️', '#ec4899', 'shopee,lazada,tiki,tiktok shop,quan ao,giay,my pham,uniqlo,mua', 6),
  E('Con cái & Giáo dục', '🎓', '#14b8a6', 'hoc phi,truong,tieu hoc,thcs,thpt,lop,sach,hoc them,mam non,khoa hoc,do choi,sua bot,bim,ban dai dien', 7),
  E('Sức khoẻ', '💊', '#ef4444', 'thuoc,benh vien,phong kham,kham,nha thuoc,long chau,pharmacity,bao hiem y te,gym', 8),
  E('Giải trí & Du lịch', '🎬', '#a855f7', 'phim,cgv,netflix,spotify,youtube,du lich,khach san,ve may bay,vietjet,vietnam airlines,game', 9),
  E('Hiếu hỉ & Quà tặng', '🎁', '#f43f5e', 'cuoi,dam cuoi,mung,qua,sinh nhat,ma chay,phung,li xi,bieu', 10),
  E('Gia đình', '👨‍👩‍👧', '#84cc16', 'bo me,ong ba,gui ve que,gia dinh', 11),
  E('Bảo hiểm & Tài chính', '🛡️', '#64748b', 'bao hiem,phi the,lai vay,tra gop,phi ngan hang,phi chuyen', 12),
  E('Khác', '📦', '#94a3b8', '', 99),
  I('Lương', '💼', '#22c55e', 'luong,salary,payroll', 1),
  I('Thưởng', '🏆', '#10b981', 'thuong,bonus', 2),
  I('Kinh doanh / Làm thêm', '📈', '#06b6d4', 'ban hang,doanh thu,freelance,lam them', 3),
  I('Đầu tư / Lãi', '💹', '#3b82f6', 'lai,co tuc,tiet kiem,dau tu', 4),
  I('Được tặng / Hoàn tiền', '🎀', '#f472b6', 'hoan tien,cashback,mung,qua', 5),
  I('Thu khác', '💰', '#94a3b8', '', 99),
];
