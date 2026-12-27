---
title: "Xây công cụ tra cứu thuốc bảo vệ thực vật từ văn bản chính thức"
published: 2026-11-28
updated: 2026-12-26
description: "Vì sao tôi xây cơ sở dữ liệu thuốc bảo vệ thực vật từ thông tư chính thức trên Google Apps Script và Google Sheets, và những nguyên tắc dữ liệu tôi giữ."
image: "/assets/images/huong/cover-eco-agri-tech.webp"
tags: ["BVTV", "Dữ liệu", "Công cụ", "Nông nghiệp"]
category: "AI & Công cụ"
lang: "vi"
author: "Hướng Nguyễn"
pinned: false
draft: false
seoTitle: "Xây công cụ tra cứu thuốc bảo vệ thực vật từ văn bản chính thức | Hướng Nguyễn"
imageAlt: "Minh hoạ công cụ tra cứu thuốc bảo vệ thực vật xây từ dữ liệu chính thức"
---

Tra cứu thuốc bảo vệ thực vật nghe có vẻ đơn giản: gõ tên thuốc, xem hoạt chất, xem phạm vi sử dụng. Nhưng khi bắt tay vào xây một công cụ tra cứu cho công việc tại ECO, tôi mới thấy phần khó nhất không nằm ở giao diện, mà nằm ở dữ liệu: lấy từ đâu, có đúng không, có mới nhất không, và có bị trùng lặp hay không.

## Vấn đề

Trong công việc hằng ngày, câu hỏi về thuốc BVTV xuất hiện liên tục: tên thương phẩm nào chứa hoạt chất gì, dùng cho cây trồng nào, có nằm trong danh mục được phép hay không. Nếu tra từng nguồn rời rạc, kết quả dễ chậm và khó đối chiếu; nếu lấy dữ liệu từ trang của bên thứ ba, khó biết thông tin có còn đúng với văn bản hiện hành hay không.

## Chọn nguồn chính thức thay vì sao chép

Thay vì thu thập dữ liệu từ các trang tra cứu của bên thứ ba, tôi xây cơ sở dữ liệu từ các thông tư chính thức của cơ quan quản lý — nguồn gốc pháp lý của danh mục thuốc được phép sử dụng. Cách này chậm hơn, nhưng mỗi dòng dữ liệu đều truy được về văn bản gốc, và khi có thông tư mới, việc cập nhật có căn cứ rõ ràng.

Với dữ liệu liên quan đến an toàn cây trồng và người sử dụng, "gần đúng" là không đủ. Một thông tin sai về phạm vi sử dụng có thể dẫn đến hậu quả thật ngoài vườn.

## Cách tôi làm

1. **Trích xuất từ văn bản gốc:** đưa dữ liệu thuốc, hoạt chất và phạm vi sử dụng từ các thông tư chính thức vào bảng có cấu trúc.
2. **Làm sạch và khử trùng lặp:** chuẩn hoá tên thuốc, tên hoạt chất và cách ghi phạm vi sử dụng trước khi đưa lên công cụ.
3. **Đối chiếu chéo:** so sánh số lượng thuốc, hoạt chất và phạm vi sử dụng với các nguồn tham chiếu khác để phát hiện thiếu sót.
4. **Xây webapp nhẹ:** chạy trên nền Google Apps Script và Google Sheets, đủ nhẹ để dùng hằng ngày và đủ minh bạch để kiểm tra lại dữ liệu bất cứ lúc nào.
5. **Giữ liên kết truy ngược:** mỗi thông tin có thể lần lại văn bản gốc để kiểm tra khi cần.

## Kiểm tra chéo từng con số

Trong quá trình xây dựng, tôi liên tục đối chiếu số lượng thuốc, hoạt chất và phạm vi sử dụng giữa cơ sở dữ liệu của mình với các nguồn tham chiếu khác. Khi hai con số lệch nhau, câu hỏi không phải là "bên nào đúng" một cách cảm tính, mà là "mỗi bên đang đếm theo định nghĩa nào". Rất nhiều chênh lệch biến mất khi định nghĩa đếm được làm rõ; phần còn lại mới là lỗi thật cần sửa.

## Kết quả & phạm vi sử dụng

Công cụ đang được dùng nội bộ tại ECO AGRO VN và là một trong **4 hệ thống AI/tự động hoá nội bộ** dùng cho khoảng 2–5 người. Tôi không công bố số liệu thời gian tiết kiệm vì chưa đo đạc bài bản.

- Chi tiết công cụ: [Công cụ tra cứu thuốc BVTV](/projects/tra-cuu-thuoc-bvtv/)
- Tổng hợp hệ thống: [Hệ thống AI/tự động hoá nội bộ tại ECO](/projects/he-thong-ai-eco/)

## Bài học

Xây công cụ dữ liệu dạy tôi rằng phần lớn công việc nằm ở chỗ không ai nhìn thấy: làm sạch, khử trùng lặp, đối chiếu và ghi lại nguồn gốc của từng dòng. Giao diện chỉ là lớp cuối cùng. Ai muốn làm công cụ đáng tin thì phải yêu cả phần việc thầm lặng đó.

## Liên kết

- [Công cụ tra cứu thuốc BVTV](/projects/tra-cuu-thuoc-bvtv/)
- [Hệ thống AI/tự động hoá nội bộ tại ECO](/projects/he-thong-ai-eco/)
- [Giới thiệu về tôi](/about/) · [Liên hệ trao đổi](/lien-he/)
