# Website tĩnh HTML / CSS / JS

Không cần cài đặt, không cần build, không có thư viện JS bên thứ ba.

## Cấu trúc

    index.html, <slug>.html   mỗi trang một file
    404.html
    assets/css/               CSS dùng chung; pages/<slug>.css là CSS riêng từng trang
    assets/js/main.js         menu mobile, slider, tab, accordion, zoom ảnh, header dính
    assets/images/, fonts/
    vercel.json               bật URL dạng /<slug>
    dev-server.js             xem thử ở local với URL giống Vercel

## Chạy local

- Mở trực tiếp `index.html` bằng trình duyệt, hoặc
- `node dev-server.js` rồi vào http://localhost:3000 (URL dạng `/<slug>`).

Link trong HTML viết dạng `ten-trang.html` để mở được trực tiếp từ ổ đĩa.
Trên Vercel (và dev-server) `cleanUrls` tự chuyển thành `/ten-trang`.

## Deploy Vercel

- Dashboard: import repo, đặt **Root Directory** = `html`, Framework Preset = **Other**,
  không cần Build Command.
- CLI: `cd html && npx vercel` (bản thử), `npx vercel --prod` (bản chính).

## Thêm trang mới

Sao chép một trang cùng loại, đổi tên `<slug>.html`, rồi link tới `<slug>.html`.

## Giới hạn của bản tĩnh

Giỏ hàng (`assets/js/cart.js`) lưu trong trình duyệt của khách (localStorage), có giá theo bậc
như bản gốc. Không có backend nhận đơn: bấm "Đặt hàng" sẽ mở ứng dụng email với nội dung đơn
gửi tới `ORDER_EMAIL` (đầu file cart.js) và hiện hotline để khách gọi xác nhận.
Tìm kiếm và đánh giá sản phẩm không có backend.
Link ra ngoài và link tới trang không có trong dự án đã được bỏ `href`.
