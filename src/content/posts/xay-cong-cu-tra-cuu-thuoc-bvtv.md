---
title: "Xây công cụ tra cứu thuốc bảo vệ thực vật từ văn bản chính thức"
published: 2026-11-28
description: "Vì sao tôi chọn xây cơ sở dữ liệu thuốc bảo vệ thực vật từ thông tư chính thức, và những nguyên tắc dữ liệu tôi giữ khi làm công cụ này."
image: "/assets/images/huong/cover-eco-agri-tech.webp"
tags: ["BVTV", "Dữ liệu", "Công cụ", "Nông nghiệp"]
category: "Công cụ"
lang: "vi"
author: "Hướng Nguyễn"
pinned: false
draft: false
---

Tra cứu thuốc bảo vệ thực vật nghe có vẻ đơn giản: gõ tên thuốc, xem hoạt chất, xem phạm vi sử dụng. Nhưng khi bắt tay vào xây một công cụ tra cứu cho công việc tại ECO, tôi mới thấy phần khó nhất không nằm ở giao diện, mà nằm ở dữ liệu: lấy từ đâu, có đúng không, có mới nhất không, và có bị trùng lặp hay không.

## Chọn nguồn chính thức thay vì sao chép

Thay vì thu thập dữ liệu từ các trang tra cứu của bên thứ ba, tôi xây cơ sở dữ liệu từ các thông tư chính thức của cơ quan quản lý — nguồn gốc pháp lý của danh mục thuốc được phép sử dụng. Cách này chậm hơn, nhưng mỗi dòng dữ liệu đều truy được về văn bản gốc, và khi có thông tư mới, việc cập nhật có căn cứ rõ ràng.

Với dữ liệu liên quan đến an toàn cây trồng và người sử dụng, "gần đúng" là không đủ. Một thông tin sai về phạm vi sử dụng có thể dẫn đến hậu quả thật ngoài vườn.

## Kiểm tra chéo từng con số

Trong quá trình xây dựng, tôi liên tục đối chiếu số lượng thuốc, hoạt chất và phạm vi sử dụng giữa cơ sở dữ liệu của mình với các nguồn tham chiếu khác. Khi hai con số lệch nhau, câu hỏi không phải là "bên nào đúng" một cách cảm tính, mà là "mỗi bên đang đếm theo định nghĩa nào". Rất nhiều chênh lệch biến mất khi định nghĩa đếm được làm rõ; phần còn lại mới là lỗi thật cần sửa.

Công cụ cuối cùng là một webapp tra cứu chạy trên nền Google Apps Script và Google Sheets — đủ nhẹ để dùng hằng ngày, và đủ minh bạch để kiểm tra lại dữ liệu bất cứ lúc nào.

## Bài học rút ra

Xây công cụ dữ liệu dạy tôi rằng phần lớn công việc nằm ở chỗ không ai nhìn thấy: làm sạch, khử trùng lặp, đối chiếu và ghi lại nguồn gốc của từng dòng. Giao diện chỉ là lớp cuối cùng. Ai muốn làm công cụ đáng tin thì phải yêu cả phần việc thầm lặng đó.
