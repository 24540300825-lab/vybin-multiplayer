// Phiên bản bản dựng + phiên bản GIAO THỨC mạng.
// Tăng PROTO khi đổi định dạng tin nhắn theo cách bản cũ không hiểu được (hiếm). Hai máy khác PROTO sẽ được báo "tải lại trang".
// APP_VERSION chỉ để hiển thị/chẩn đoán; đổi mỗi lần phát hành.
export const APP_VERSION='2026.12.25-noel3';
export const PROTO = 3;
export const APP_NAME = 'VIBE LAB';
/** phím tải lại trang theo máy đang dùng */
export const RELOAD_KEY = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform || navigator.userAgent || '') ? 'Cmd + Shift + R' : 'Ctrl + F5';
