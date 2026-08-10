// catalog.js — Dữ liệu truyện TĨNH cho site MangaVerse (chỉ để tạo cảm giác "site
// thật"). Không tải ảnh ngoài: bìa = gradient CSS + emoji. Search lọc mảng này
// client-side; điểm khai thác SSTI nằm ẩn phía sau (xem search-view / comic-detail-view).

export const SITE = {
    name: 'MangaVerse',
    tagline: 'Kho truyện tranh cập nhật mỗi ngày'
};

// Mỗi truyện: id (slug), title, author, genres[], status, rating, year,
// cover {c1,c2,emoji} (gradient + icon), synopsis, chapters[].
export const COMICS = [
    {
        id: 'kiem-si-lang-thang', title: 'Kiếm Sĩ Lang Thang', author: 'Hoàng Vũ',
        genres: ['Hành động', 'Phiêu lưu', 'Kiếm hiệp'], status: 'Đang tiến hành', rating: 4.8, year: 2023,
        cover: { c1: '#7c3aed', c2: '#4338ca', emoji: '⚔️' },
        synopsis: 'Một kiếm sĩ mất trí nhớ lang thang khắp lục địa, truy tìm kẻ đã hủy diệt môn phái của mình. Mỗi trận đấu hé lộ một mảnh ký ức.',
        chapters: cx(48)
    },
    {
        id: 'hoc-vien-phep-thuat', title: 'Học Viện Phép Thuật Ánh Trăng', author: 'Mai Linh',
        genres: ['Học đường', 'Phép thuật', 'Lãng mạn'], status: 'Đang tiến hành', rating: 4.6, year: 2024,
        cover: { c1: '#db2777', c2: '#7c3aed', emoji: '🌙' },
        synopsis: 'Cô gái không có tài năng phép thuật bỗng trúng tuyển học viện danh giá nhất vương quốc. Bí mật nằm ở dòng máu cô mang.',
        chapters: cx(31)
    },
    {
        id: 'do-thi-than-thoai', title: 'Đô Thị Thần Thoại', author: 'Trần Kỳ',
        genres: ['Đô thị', 'Siêu nhiên', 'Hài hước'], status: 'Đang tiến hành', rating: 4.5, year: 2022,
        cover: { c1: '#0891b2', c2: '#0e7490', emoji: '🏙️' },
        synopsis: 'Thần thoại cổ đại thức tỉnh giữa lòng thành phố hiện đại. Một nhân viên văn phòng bình thường vô tình trở thành người canh giữ cửa ngõ hai thế giới.',
        chapters: cx(60)
    },
    {
        id: 'dau-bep-huyen-thoai', title: 'Đầu Bếp Huyền Thoại', author: 'Lê Sơn',
        genres: ['Ẩm thực', 'Đời thường', 'Thi đấu'], status: 'Hoàn thành', rating: 4.9, year: 2021,
        cover: { c1: '#ea580c', c2: '#dc2626', emoji: '🍜' },
        synopsis: 'Từ quán mì nhỏ ven đường đến sân khấu ẩm thực thế giới — hành trình của một đầu bếp tin rằng món ăn có thể chữa lành mọi vết thương.',
        chapters: cx(120)
    },
    {
        id: 'vu-tru-song-song', title: 'Vũ Trụ Song Song', author: 'Phạm An',
        genres: ['Khoa học', 'Kỳ ảo', 'Tâm lý'], status: 'Đang tiến hành', rating: 4.4, year: 2024,
        cover: { c1: '#2563eb', c2: '#1e3a8a', emoji: '🌌' },
        synopsis: 'Mỗi lựa chọn tạo ra một vũ trụ mới. Nhà vật lý trẻ phát hiện cách du hành giữa chúng — và cái giá phải trả cho mỗi lần dịch chuyển.',
        chapters: cx(27)
    },
    {
        id: 'bong-ma-hoc-duong', title: 'Bóng Ma Học Đường', author: 'Ngô Hà',
        genres: ['Kinh dị', 'Bí ẩn', 'Học đường'], status: 'Đang tiến hành', rating: 4.3, year: 2023,
        cover: { c1: '#4b5563', c2: '#111827', emoji: '👻' },
        synopsis: 'Ngôi trường cũ giấu một lời nguyền. Nhóm học sinh điều tra loạt biến mất bí ẩn, càng đào sâu càng thấy sự thật rùng rợn.',
        chapters: cx(18)
    },
    {
        id: 'nu-hoang-bang-gia', title: 'Nữ Hoàng Băng Giá', author: 'Đỗ Quyên',
        genres: ['Cổ trang', 'Cung đấu', 'Lãng mạn'], status: 'Đang tiến hành', rating: 4.7, year: 2022,
        cover: { c1: '#0ea5e9', c2: '#6366f1', emoji: '❄️' },
        synopsis: 'Công chúa lưu vong trở về giành lại ngai vàng bằng trí tuệ và băng thuật. Mỗi nước cờ trong triều đình là một canh bạc sinh tử.',
        chapters: cx(52)
    },
    {
        id: 'game-thu-toi-thuong', title: 'Game Thủ Tối Thượng', author: 'Vũ Khang',
        genres: ['Game', 'Hành động', 'Xuyên không'], status: 'Đang tiến hành', rating: 4.6, year: 2024,
        cover: { c1: '#16a34a', c2: '#065f46', emoji: '🎮' },
        synopsis: 'Bị kẹt trong tựa game sinh tồn khắc nghiệt nhất, cao thủ hạng nhất phải leo 100 tầng tháp để tìm đường về thế giới thực.',
        chapters: cx(73)
    }
];

// Sinh danh sách chương giả (đủ để trang chi tiết trông thật).
function cx(n) {
    const out = [];
    for (let i = n; i >= 1; i--) out.push({ n: i, title: `Chương ${i}`, date: `${(i % 28) + 1}/0${(i % 9) + 1}` });
    return out;
}

export const COMIC_BY_ID = Object.fromEntries(COMICS.map((c) => [c.id, c]));

// Bỏ dấu tiếng Việt để search không phân biệt dấu (người dùng hay gõ không dấu).
function fold(str) {
    return str.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
}

// Lọc theo query (tên/tác giả/thể loại) — dùng cho trang kết quả search.
export function searchComics(q) {
    const s = fold((q || '').trim());
    if (!s) return [];
    return COMICS.filter((c) =>
        fold(c.title).includes(s) ||
        fold(c.author).includes(s) ||
        c.genres.some((g) => fold(g).includes(s)));
}
